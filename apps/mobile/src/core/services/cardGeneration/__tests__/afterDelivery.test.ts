import { NORMAL_CARD_MARKER, PRIVACY_NOTICE_VALUE } from '@ezazi/clinical-rules';

import { writeCard } from '@/core/db/card';
import { encounterTypeName } from '@/core/db/constants/encounter';
import { MISSED_ENCOUNTER } from '@/core/db/constants/obs';
import { DECISION_PENDING } from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, visitAttributeRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { utcIsoTimestamp } from '@/core/utils/datetime';

import { scanAllVisits } from '../scan';

/**
 * After a saved delivery (Android `DeliveryDetailsRepository`): the visit holds a DELIVERY_OUTCOME_STAGE3 encounter and the
 * first postpartum card `Stage3_Hour1_1`, Decision Pending 'false'. Only that first card is created; the card schedule after
 * it is Stage 4's work, so the minute scan must leave the visit alone. The state is written here with the same core writers
 * the save uses (a labour test never imports the delivery feature).
 */
const IDENTITY = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const names = (db: DbHandle) =>
  encounterRepo
    .findTimelineByVisit(DEV_VISIT_UUID, db)
    .map((row) => (row.encounter_type_uuid ? encounterTypeName(row.encounter_type_uuid) : null));

describe('the minute scan after a saved delivery', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => {
      seedDevPatient({ providerUuid: IDENTITY.providerUuid, now: NOW }, tx);
      encounterRepo.insertDeliveryOutcomeStage3(
        {
          uuid: newUuid(),
          visituuid: DEV_VISIT_UUID,
          encounter_time: utcIsoTimestamp(NOW - 5 * MINUTE),
          provider_uuid: IDENTITY.providerUuid,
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
        IDENTITY,
        tx,
      );
      visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'false', tx);
    }, db);
  });

  afterEach(() => ctx.close());

  it('creates no card at any later time, so Stage 1 and Stage 2 do not resume and no later postpartum card appears', () => {
    for (const hours of [1, 5, 16, 30]) {
      const result = scanAllVisits(IDENTITY, NOW + hours * HOUR, db);
      expect(result).toMatchObject({ cardsCreated: 0, decisionPendingSet: 0, preSyncDue: 0, duplicatesSkipped: 0 });
    }
    expect(names(db).at(-1)).toBe('Stage3_Hour1_1');
    expect(names(db).filter((name) => name?.startsWith('Stage3'))).toEqual(['Stage3_Hour1_1']);
  });

  it('never sets Decision Pending, and arms no alarm (no next due time)', () => {
    const result = scanAllVisits(IDENTITY, NOW + 30 * HOUR, db);

    expect(result.nextDueAt).toBeNull();
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false');
  });

  it('does not mark the new first postpartum card missed: it is the newest card and pending', () => {
    scanAllVisits(IDENTITY, NOW + 2 * HOUR, db);

    const first = encounterRepo.findTimelineByVisit(DEV_VISIT_UUID, db).at(-1)!;
    expect(obsRepo.listByEncounter(first.uuid, db).filter((row) => row.conceptuuid === MISSED_ENCOUNTER)).toHaveLength(0);
  });
});
