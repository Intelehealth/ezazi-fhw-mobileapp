import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { DeliveryInput } from '@ezazi/clinical-rules';

import { DELIVERY_OUTCOME_STAGE3 } from '@/core/db/constants/encounter';
import * as concepts from '@/core/db/constants/obs';
import { encounterRepo, obsRepo, visitRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { SYNC_DIRTY, SYNC_CLEAN, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { readDeliveryRecord } from '@/core/delivery/deliveryRecord';
import { utcOffsetMinutesAt } from '@/core/utils/datetime';

import { saveDelivery, updateDelivery } from '../deliveryRepository';

jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const MINUTE = 60_000;
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const LATER = NOW + 60 * MINUTE;

function wall(at: number): { date: string; time: string } {
  const d = new Date(at + utcOffsetMinutesAt(at) * MINUTE);
  const p = (n: number) => String(n).padStart(2, '0');
  return { date: `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, time: `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}` };
}
const delivery = wall(NOW - 30 * MINUTE);
const placenta = wall(NOW - 15 * MINUTE);

const LIVE: DeliveryInput = {
  [F.DATE_OF_DELIVERY]: delivery.date,
  [F.TIME_OF_DELIVERY]: delivery.time,
  [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
  [F.PERINEAL_TEAR]: V.NO,
  [F.PLACENTA_STATUS]: 'Complete',
  [F.PLACENTA_DATE]: placenta.date,
  [F.PLACENTA_TIME]: placenta.time,
  [F.PLACENTA_ABNORMALITY]: V.NO,
  [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)'],
  [F.BIRTH_TYPE]: V.LIVE_BIRTH,
  [F.SEX]: 'Female',
  [F.APGAR_1_MIN]: '8',
  [F.APGAR_5_MIN]: '9',
  [F.RESUSCITATION]: V.NO,
  [F.BIRTH_WEIGHT]: '3100',
  [F.SKIN_TO_SKIN]: V.YES,
  [F.BREASTFED_FIRST_HOUR]: V.YES,
  [F.GESTATION]: 'Full-term',
  [F.CONGENITAL_ANOMALY]: V.NO,
};

describe('updateDelivery (Edit of a saved delivery, 2026-12-29)', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: NOW }, tx), db);
  });
  afterEach(() => ctx.close());

  const save = () => {
    const result = saveDelivery({ visitUuid: DEV_VISIT_UUID, input: LIVE, openedAtMs: NOW - 5 * MINUTE, writer: WRITER, now: NOW }, db);
    if (result.kind !== 'saved') throw new Error(`save: ${result.kind}`);
    return result.encounterUuid;
  };
  const update = (input: DeliveryInput, writer = WRITER) =>
    updateDelivery({ visitUuid: DEV_VISIT_UUID, input, writer, now: LATER }, db);
  const rowOf = (encounterUuid: string, concept: string) =>
    obsRepo.listByEncounter(encounterUuid, db).filter((row) => row.conceptuuid === concept);
  /** As after a sync: every row of the delivery clean, so a test sees what the edit marks. */
  const markSynced = (encounterUuid: string) => {
    ctx.client.run('UPDATE tbl_obs SET sync = ? WHERE encounteruuid = ?', [SYNC_CLEAN ? 1 : 0, encounterUuid]);
    ctx.client.run('UPDATE tbl_encounter SET sync = ? WHERE uuid = ?', [SYNC_CLEAN ? 1 : 0, encounterUuid]);
  };

  it('writes nothing when the answers are the stored ones', () => {
    const encounterUuid = save();
    markSynced(encounterUuid);
    expect(update(LIVE)).toEqual({ kind: 'unchanged' });
    expect(encounterRepo.findByUuid(encounterUuid, db)?.sync).toBe(SYNC_CLEAN);
  });

  it('rewrites a changed answer in place: same row, created_date kept, row and encounter marked for sync', () => {
    const encounterUuid = save();
    markSynced(encounterUuid);
    const [before] = rowOf(encounterUuid, concepts.MODE_OF_DELIVERY);
    const result = update({ ...LIVE, [F.MODE_OF_DELIVERY]: 'Ventouse Assisted Vaginal Delivery' });
    expect(result).toMatchObject({ kind: 'updated', rewritten: 1, added: 0, voided: 0 });
    const [after] = rowOf(encounterUuid, concepts.MODE_OF_DELIVERY);
    expect(after.uuid).toBe(before.uuid);
    expect(after.value).toBe('Ventouse Assisted Vaginal Delivery');
    expect(after.created_date).toBe(before.created_date);
    expect(after.sync).toBe(SYNC_DIRTY);
    expect(encounterRepo.findByUuid(encounterUuid, db)?.sync).toBe(SYNC_DIRTY);
    // Only the changed row is sent again.
    expect(rowOf(encounterUuid, concepts.BIRTH_WEIGHT)[0].sync).toBe(SYNC_CLEAN);
  });

  it('rewrites an "Other - text" and a "Yes - degree" answer in the stored form', () => {
    const encounterUuid = save();
    update({ ...LIVE, [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: 'Home birth', [F.PERINEAL_TEAR]: V.YES, [F.PERINEAL_TEAR_DEGREE]: 'Second Degree' });
    expect(rowOf(encounterUuid, concepts.MODE_OF_DELIVERY)[0].value).toBe('Other - Home birth');
    expect(readDeliveryRecord(DEV_VISIT_UUID, db)?.input[F.PERINEAL_TEAR_DEGREE]).toBe('Second Degree');
  });

  it('voids an answer that is no longer given, and keeps the encounter and its time', () => {
    const encounterUuid = save();
    const time = encounterRepo.findByUuid(encounterUuid, db)?.encounter_time;
    const [abnormality] = rowOf(encounterUuid, concepts.PLACENTA_CORD_ABNORMALITY);
    const result = update({ ...LIVE, [F.PLACENTA_ABNORMALITY]: null });
    expect(result).toMatchObject({ kind: 'updated', voided: 1 });
    expect(obsRepo.listByEncounter(encounterUuid, db).map((row) => row.uuid)).not.toContain(abnormality.uuid);
    expect(encounterRepo.findByUuid(encounterUuid, db)?.encounter_time).toBe(time);
    expect(encounterRepo.findByVisit(DEV_VISIT_UUID, db).filter((e) => e.encounter_type_uuid === DELIVERY_OUTCOME_STAGE3)).toHaveLength(1);
  });

  it('adds a newly answered input as a new row timed at the update', () => {
    const encounterUuid = save();
    update({ ...LIVE, [F.PLACENTA_ABNORMALITY]: null });
    const result = update(LIVE);
    expect(result).toMatchObject({ kind: 'updated', added: 1 });
    const [row] = rowOf(encounterUuid, concepts.PLACENTA_CORD_ABNORMALITY);
    expect(row.voided).toBe(VOIDED_NO);
    expect(row.created_date).toBe('2026-10-23 11:00:00');
  });

  it('keeps the locked inputs as stored, whatever the form sends', () => {
    save();
    const other = wall(NOW - 45 * MINUTE);
    update({ ...LIVE, [F.TIME_OF_DELIVERY]: other.time, [F.BIRTH_TYPE]: V.STILLBIRTH, [F.STILLBIRTH_TYPE]: V.FRESH, [F.SEX]: 'Male' });
    const stored = readDeliveryRecord(DEV_VISIT_UUID, db)!.input;
    expect(stored[F.TIME_OF_DELIVERY]).toBe(delivery.time);
    expect(stored[F.BIRTH_TYPE]).toBe(V.LIVE_BIRTH);
    expect(stored[F.SEX]).toBe('Male');
  });

  it('refuses invalid answers and writes nothing', () => {
    const encounterUuid = save();
    markSynced(encounterUuid);
    expect(update({ ...LIVE, [F.SEX]: null }).kind).toBe('invalid');
    expect(encounterRepo.findByUuid(encounterUuid, db)?.sync).toBe(SYNC_CLEAN);
  });

  it('is refused without a saved delivery, on a closed visit, and for a nurse who does not hold the visit', () => {
    expect(update(LIVE)).toEqual({ kind: 'notEditable', reason: 'noDelivery' });
    save();
    expect(update({ ...LIVE, [F.SEX]: 'Male' }, { ...WRITER, providerUuid: 'someone-else' })).toEqual({ kind: 'notEditable', reason: 'notVisitHolder' });
    encounterRepo.insertVisitComplete({ uuid: 'vc', visitUuid: DEV_VISIT_UUID, providerUuid: WRITER.providerUuid, encounterTime: '2026-10-23 12:00:00' }, db);
    expect(update({ ...LIVE, [F.SEX]: 'Male' })).toEqual({ kind: 'notEditable', reason: 'visitClosed' });
    expect(readDeliveryRecord(DEV_VISIT_UUID, db)!.input[F.SEX]).toBe('Female');
    expect(visitRepo.findPatientUuidByVisit(DEV_VISIT_UUID, db)).toBeTruthy();
  });
});
