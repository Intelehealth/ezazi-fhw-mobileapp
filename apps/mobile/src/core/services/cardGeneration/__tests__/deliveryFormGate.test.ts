import { DECISION_PENDING_SET } from '@ezazi/clinical-rules';

import { writeCard } from '@/core/db/card';
import { encounterTypeName } from '@/core/db/constants/encounter';
import { DECISION_PENDING } from '@/core/db/constants/visit';
import { encounterRepo, visitAttributeRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { utcIsoTimestamp } from '@/core/utils/datetime';

import { beginDeliveryForm, endDeliveryForm, isDeliveryFormOpen, resetDeliveryFormGate } from '../deliveryFormGate';
import { nextDueAtForVisit, scanVisit } from '../scan';

jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const IDENTITY = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const MINUTE = 60_000;

describe('delivery form gate (cards pause while the delivery form is open)', () => {
  let ctx: TestDb;
  let db: DbHandle;
  const latestName = () => {
    const latest = encounterRepo.findLatestClinicalByVisit(DEV_VISIT_UUID, db);
    return latest?.encounter_type_uuid ? encounterTypeName(latest.encounter_type_uuid) : null;
  };

  beforeEach(async () => {
    resetDeliveryFormGate();
    ctx = await createTestDb();
    db = ctx.db;
    // The fake patient: latest card Stage1_Hour2_2, 20 minutes before NOW; the next card is due in 10 minutes.
    transact((tx) => seedDevPatient({ providerUuid: IDENTITY.providerUuid, now: NOW }, tx), db);
  });
  afterEach(() => {
    resetDeliveryFormGate();
    ctx.close();
  });

  it('tracks the open forms per visit', () => {
    expect(isDeliveryFormOpen('v1')).toBe(false);
    beginDeliveryForm('v1');
    expect(isDeliveryFormOpen('v1')).toBe(true);
    expect(isDeliveryFormOpen('v2')).toBe(false);
    endDeliveryForm('v1');
    expect(isDeliveryFormOpen('v1')).toBe(false);
  });

  it('creates no card and reports no due time while the form is open', () => {
    beginDeliveryForm(DEV_VISIT_UUID);
    const result = scanVisit(DEV_VISIT_UUID, IDENTITY, NOW + 31 * MINUTE, db);
    expect(result).toMatchObject({ cardsCreated: 0, decisionPendingSet: 0, missedMarkers: 0, nextDueAt: null });
    expect(latestName()).toBe('Stage1_Hour2_2');
  });

  it('arms no alarm for a paused visit (no due time), and the due time is back after the form closes', () => {
    expect(nextDueAtForVisit(DEV_VISIT_UUID, db)).not.toBeNull();
    beginDeliveryForm(DEV_VISIT_UUID);
    expect(nextDueAtForVisit(DEV_VISIT_UUID, db)).toBeNull();
    endDeliveryForm(DEV_VISIT_UUID);
    expect(nextDueAtForVisit(DEV_VISIT_UUID, db)).not.toBeNull();
  });

  it('carries on after a cancel: the due card is created once the form closes', () => {
    beginDeliveryForm(DEV_VISIT_UUID);
    scanVisit(DEV_VISIT_UUID, IDENTITY, NOW + 31 * MINUTE, db);
    endDeliveryForm(DEV_VISIT_UUID);
    const result = scanVisit(DEV_VISIT_UUID, IDENTITY, NOW + 32 * MINUTE, db);
    expect(result.cardsCreated).toBe(1);
    expect(latestName()).toBe('Stage1_Hour3_1');
    expect(result.nextDueAt).not.toBeNull();
  });

  it('does not set Decision Pending while paused, and sets it after the form closes', () => {
    // Stage 2's last card, a minute before NOW: the stage is over, the next tick marks Decision Pending.
    transact((tx) => {
      writeCard(
        { visitUuid: DEV_VISIT_UUID, cardName: 'Stage2_Hour5_4', encounterTime: utcIsoTimestamp(NOW - MINUTE), privacyNoticeValue: 'true', marker: 'NORMAL' },
        IDENTITY,
        tx,
      );
    }, db);
    // A fresh gate for a different visit changes nothing for this one.
    beginDeliveryForm('another-visit');
    expect(scanVisit(DEV_VISIT_UUID, IDENTITY, NOW + 301 * MINUTE, db).decisionPendingSet).toBe(1);
    visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'false', db); // back to the start

    beginDeliveryForm(DEV_VISIT_UUID);
    expect(scanVisit(DEV_VISIT_UUID, IDENTITY, NOW + 302 * MINUTE, db).decisionPendingSet).toBe(0);
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false');

    endDeliveryForm(DEV_VISIT_UUID);
    expect(scanVisit(DEV_VISIT_UUID, IDENTITY, NOW + 303 * MINUTE, db).decisionPendingSet).toBe(1);
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe(DECISION_PENDING_SET);
  });

  describe('holds are counted per visit', () => {
    it('two forms for one visit: the first end does not release it, the second does', () => {
      beginDeliveryForm('v1');
      beginDeliveryForm('v1');
      endDeliveryForm('v1');
      expect(isDeliveryFormOpen('v1')).toBe(true);
      endDeliveryForm('v1');
      expect(isDeliveryFormOpen('v1')).toBe(false);
    });
    it('an end without a begin changes nothing and does not go negative', () => {
      endDeliveryForm('v1');
      expect(isDeliveryFormOpen('v1')).toBe(false);
      beginDeliveryForm('v1');
      expect(isDeliveryFormOpen('v1')).toBe(true);
    });
    it('other visits are not affected', () => {
      beginDeliveryForm('v1');
      beginDeliveryForm('v2');
      endDeliveryForm('v1');
      expect(isDeliveryFormOpen('v1')).toBe(false);
      expect(isDeliveryFormOpen('v2')).toBe(true);
    });
    it('an end from before a reset (a stale epoch) does not release the next hold', () => {
      const stale = beginDeliveryForm('v1');
      resetDeliveryFormGate();
      beginDeliveryForm('v1');
      endDeliveryForm('v1', stale);
      expect(isDeliveryFormOpen('v1')).toBe(true);
    });
  });
});
