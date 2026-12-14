import { NORMAL_CARD_MARKER, PRIVACY_NOTICE_VALUE } from '@ezazi/clinical-rules';

import { writeCard } from '@/core/db/card';
import { encounterRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_PATIENT, DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';

import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { newUuid } from '@/core/db/uuid';
import { utcIsoTimestamp } from '@/core/utils/datetime';

import { activeStageOf, buildCheckpoints, endStageOf } from '../../domain/timelineModel';
import { readPatient, readTimeline } from '../timelineReader';

const PROVIDER = 'provider-1';
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);

describe('readTimeline', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: PROVIDER, now: NOW }, tx), db);
  });

  afterEach(() => ctx.close());

  it('reads the patient header, with gravida from the Admission obs', () => {
    expect(readPatient(DEV_VISIT_UUID, db)).toMatchObject({
      patientUuid: DEV_PATIENT.uuid,
      openmrsId: DEV_PATIENT.openmrsId,
      firstName: DEV_PATIENT.firstName,
      lastName: DEV_PATIENT.lastName,
      gravida: '1',
    });
  });

  it('reads no patient for an unknown visit', () => {
    expect(readPatient('no-such-visit', db)).toBeNull();
  });

  it('shows the fake patient as completed, completed, missed, SOS, due and upcoming', () => {
    const snapshot = readTimeline(DEV_VISIT_UUID, PROVIDER, db);

    const checkpoints = buildCheckpoints(snapshot.cards, snapshot.visit, NOW);
    expect(checkpoints.map((c) => c.status)).toEqual([
      'completed', 'completed', 'missed', 'completed', 'dueNow', 'upcoming',
    ]);
    expect(checkpoints.map((c) => Boolean(c.isSos))).toEqual([false, false, false, true, false, false]);
    expect(snapshot.currentCardName).toBe('Stage1_Hour2_2');
  });

  it('knows whether the logged-in provider holds the visit', () => {
    expect(readTimeline(DEV_VISIT_UUID, PROVIDER, db).visit.isVisitHolder).toBe(true);
    expect(readTimeline(DEV_VISIT_UUID, 'someone-else', db).visit.isVisitHolder).toBe(false);
    expect(readTimeline(DEV_VISIT_UUID, null, db).visit.isVisitHolder).toBe(false);
  });

  it('dates a completed card by its newest observation', () => {
    const first = readTimeline(DEV_VISIT_UUID, PROVIDER, db).cards[0];
    expect(first.hasRealObs).toBe(true);
    expect(first.recordedAt).toBe('2026-10-23 08:10:00');
  });

  it('reads the FHR, BP and temperature a card captured, and nothing it did not', () => {
    const [first, second, missed] = readTimeline(DEV_VISIT_UUID, PROVIDER, db).cards;
    expect(first.vitals).toEqual({ fhr: '150', systolic: '145', diastolic: '92', temperature: '98.6' });
    expect(second.vitals).toEqual({ fhr: '165' });
    expect(missed.vitals).toEqual({});
  });

  it('puts the captured values on completed checkpoints only', () => {
    const snapshot = readTimeline(DEV_VISIT_UUID, PROVIDER, db);
    const [first, , missed] = buildCheckpoints(snapshot.cards, snapshot.visit, NOW);
    expect(first.vitals).toEqual({ fhr: '150', systolic: '145', diastolic: '92', temperature: '98.6' });
    expect(missed.vitals).toBeUndefined();
  });

  describe('after a saved delivery (DELIVERY_OUTCOME_STAGE3 + the first postpartum card)', () => {
    beforeEach(() => {
      transact((tx) => {
        encounterRepo.insertDeliveryOutcomeStage3(
          {
            uuid: newUuid(),
            visituuid: DEV_VISIT_UUID,
            encounter_time: utcIsoTimestamp(NOW - 5 * 60_000),
            provider_uuid: PROVIDER,
            voided: VOIDED_NO,
            sync: SYNC_DIRTY,
          },
          tx,
        );
        writeCard(
          {
            visitUuid: DEV_VISIT_UUID,
            cardName: 'Stage3_Hour1_1',
            encounterTime: utcIsoTimestamp(NOW),
            privacyNoticeValue: PRIVACY_NOTICE_VALUE,
            marker: NORMAL_CARD_MARKER,
          },
          { providerUuid: PROVIDER, creatorUuid: 'user-1' },
          tx,
        );
      }, db);
    });

    it('hides the delivery encounter and shows the first postpartum card last, opening nothing', () => {
      const snapshot = readTimeline(DEV_VISIT_UUID, PROVIDER, db);
      const checkpoints = buildCheckpoints(snapshot.cards, snapshot.visit, NOW);

      // The five dev cards plus the postpartum card: the delivery encounter itself is not a card (Android hides it).
      expect(snapshot.cards).toHaveLength(6);
      expect(snapshot.cards.filter((row) => row.isSos)).toHaveLength(1); // the dev SOS card only
      expect(snapshot.currentCardName).toBe('Stage3_Hour1_1');
      expect(checkpoints.at(-1)).toMatchObject({ cardName: 'Stage3_Hour1_1', status: 'dueNow', access: 'none', showEditIcon: false });
      expect(checkpoints.some((checkpoint) => checkpoint.status === 'upcoming')).toBe(false);
    });

    it('moves the strip to Very Early PP, and End Stage has no Stage 1/2 left to end', () => {
      const { currentCardName } = readTimeline(DEV_VISIT_UUID, PROVIDER, db);

      expect(activeStageOf(currentCardName)).toBe('earlyPostpartum');
      expect(endStageOf(currentCardName)).toBeNull();
    });
  });
});
