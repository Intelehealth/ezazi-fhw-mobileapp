import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { DeliveryInput } from '@ezazi/clinical-rules';

import { encounterTypeName } from '@/core/db/constants/encounter';
import { encounterRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { isDeliveryFormOpen, resetDeliveryFormGate } from '@/core/services/cardGeneration';
import { scanVisit } from '@/core/services/cardGeneration/scan';
import { scanAndRearm } from '@/core/services/monitor';
import { utcOffsetMinutesAt } from '@/core/utils/datetime';

import { openDeliveryFormSession } from '../deliveryFormSession';
import { saveDelivery } from '../deliveryRepository';

// QA stress round 2: the card-pause gate with the REAL session, scan and save (open / close / unmount / reopen).

jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
jest.mock('@/core/services/monitor', () => ({ scanAndRearm: jest.fn() }));

const IDENTITY = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const MINUTE = 60_000;
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);

function wall(at: number): { date: string; time: string } {
  const d = new Date(at + utcOffsetMinutesAt(at) * MINUTE);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, time: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` };
}

describe('delivery form gate lifecycle with the real scan', () => {
  let ctx: TestDb;
  let db: DbHandle;
  let clock = NOW;
  const names = () =>
    encounterRepo
      .findTimelineByVisit(DEV_VISIT_UUID, db)
      .map((e) => encounterTypeName(e.encounter_type_uuid ?? ''));
  const form = (): DeliveryInput => {
    const d = wall(clock - 30 * MINUTE);
    const p = wall(clock - 15 * MINUTE);
    return {
      [F.DATE_OF_DELIVERY]: d.date, [F.TIME_OF_DELIVERY]: d.time, [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery', [F.PERINEAL_TEAR]: V.NO,
      [F.PLACENTA_STATUS]: 'Complete', [F.PLACENTA_DATE]: p.date, [F.PLACENTA_TIME]: p.time, [F.AMTSL]: ['None'], [F.BIRTH_TYPE]: V.LIVE_BIRTH,
      [F.SEX]: 'Female', [F.APGAR_1_MIN]: '8', [F.APGAR_5_MIN]: '9', [F.RESUSCITATION]: V.NO, [F.BIRTH_WEIGHT]: '3000', [F.SKIN_TO_SKIN]: V.YES,
      [F.BREASTFED_FIRST_HOUR]: V.YES, [F.GESTATION]: 'Full-term', [F.CONGENITAL_ANOMALY]: V.NO,
    };
  };

  beforeEach(async () => {
    resetDeliveryFormGate();
    clock = NOW;
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: IDENTITY.providerUuid, now: NOW }, tx), db);
    (scanAndRearm as jest.Mock).mockReset().mockImplementation(async () => {
      scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db);
    });
  });
  afterEach(() => {
    resetDeliveryFormGate();
    ctx.close();
  });

  it('open: no card for hours; cancel (close): exactly one late card at the close moment, not a backfill of every missed one', async () => {
    const before = names();
    const session = openDeliveryFormSession(DEV_VISIT_UUID);
    for (const minutes of [31, 90, 240, 600]) {
      clock = NOW + minutes * MINUTE;
      expect(scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db).cardsCreated).toBe(0);
    }
    expect(names()).toEqual(before);
    await session.close();
    const after = names();
    expect(after.length).toBe(before.length + 1); // one late card, no backfill
    expect(isDeliveryFormOpen(DEV_VISIT_UUID)).toBe(false);
  });

  it('reopen after a cancel pauses again, and a save during the second session ends Stage 1/2 for good', async () => {
    const first = openDeliveryFormSession(DEV_VISIT_UUID);
    await first.close();
    const second = openDeliveryFormSession(DEV_VISIT_UUID);
    expect(isDeliveryFormOpen(DEV_VISIT_UUID)).toBe(true);
    const lastCardBefore = names().at(-1);
    clock = NOW + 5 * MINUTE;
    const result = saveDelivery({ visitUuid: DEV_VISIT_UUID, input: form(), openedAtMs: NOW, writer: IDENTITY, now: clock }, db);
    expect(result.kind).toBe('saved');
    await second.close();
    const count = names().length;
    for (const hours of [1, 6, 48]) {
      clock = NOW + hours * 60 * MINUTE;
      const scan = scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db);
      expect(scan.cardsCreated).toBe(0);
      expect(scan.decisionPendingSet).toBe(0);
      expect(scan.nextDueAt).toBeNull();
    }
    expect(names()).toHaveLength(count);
    // 2026-12-29: the save writes no Stage3_Hour1_1 card, so the last card is still the labour card from before it.
    expect(names().at(-1)).toBe(lastCardBefore);
    expect(names().at(-1)).toMatch(/^Stage[12]_/);
    expect(names().some((name) => name?.startsWith('Stage3_'))).toBe(false);
  });

  it('StrictMode-style double mount: a stale first session closing does not unpause the live second one', async () => {
    const first = openDeliveryFormSession(DEV_VISIT_UUID);
    const second = openDeliveryFormSession(DEV_VISIT_UUID);
    await first.close();
    expect(isDeliveryFormOpen(DEV_VISIT_UUID)).toBe(true);
    clock = NOW + 600 * MINUTE;
    expect(scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db).cardsCreated).toBe(0);
    await second.close();
    expect(isDeliveryFormOpen(DEV_VISIT_UUID)).toBe(false);
  });

  it('close after a failed rescan still releases, and the visit scans normally afterwards', async () => {
    (scanAndRearm as jest.Mock).mockRejectedValueOnce(new Error('alarm service down'));
    const session = openDeliveryFormSession(DEV_VISIT_UUID);
    await session.close();
    clock = NOW + 600 * MINUTE;
    expect(scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db).cardsCreated).toBeGreaterThan(0);
  });

  it('a save made while NO session is open (gate absent) is still valid and still stops Stage 1/2', () => {
    clock = NOW + 5 * MINUTE;
    expect(saveDelivery({ visitUuid: DEV_VISIT_UUID, input: form(), openedAtMs: NOW, writer: IDENTITY, now: clock }, db).kind).toBe('saved');
    clock = NOW + 600 * MINUTE;
    const scan = scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db);
    expect(scan.cardsCreated).toBe(0);
    expect(scan.nextDueAt).toBeNull();
  });

  it('logout resets the gate: a leaked session no longer pauses the visit', () => {
    openDeliveryFormSession(DEV_VISIT_UUID);
    resetDeliveryFormGate();
    expect(isDeliveryFormOpen(DEV_VISIT_UUID)).toBe(false);
    clock = NOW + 600 * MINUTE;
    expect(scanVisit(DEV_VISIT_UUID, IDENTITY, clock, db).cardsCreated).toBeGreaterThan(0);
  });

  it('a session closing after a logout reset must not release a hold taken by the next user\'s form on the same visit', async () => {
    const stale = openDeliveryFormSession(DEV_VISIT_UUID);
    resetDeliveryFormGate(); // logout
    const next = openDeliveryFormSession(DEV_VISIT_UUID); // next nurse opens the form
    await stale.close(); // the old screen finally unmounts
    expect(isDeliveryFormOpen(DEV_VISIT_UUID)).toBe(true);
    await next.close();
  });
});
