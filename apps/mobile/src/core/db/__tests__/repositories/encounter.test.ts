import { eq } from 'drizzle-orm';

import {
  DELIVERY_OUTCOME_STAGE3,
  ENCOUNTER_ADMISSION,
  encounterTypeName,
  ENCOUNTER_VITALS,
  LCG_SOS,
  STAGE1_HOUR1_1,
  STAGE3_HOUR1_1,
} from '../../constants/encounter';
import {
  existsByVisitAndType,
  findAll,
  findByUuid,
  findByVisit,
  findCurrentStageName,
  findLatestClinicalByVisit,
  findLatestEncounterTypeName,
  findLatestSosByVisit,
  findTimelineByVisit,
  findUnsynced,
  findUuidByVisitAndType,
  findVisitCompleteUuid,
  insertAdmission,
  insertCard,
  insertDeliveryOutcomeStage3,
  insertSos,
  insertVisitComplete,
  isStage3Started,
  markDirty,
  markSynced,
  markVoidedFromServer,
  upsert,
  upsertMany,
} from '../../repositories/encounter';
import { encounter } from '../../schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO, VOIDED_YES } from '../../syncFlags';
import { transact, type DbHandle } from '../../tx';
import { createTestDb, type TestDb } from '../helpers/testDb';

/**
 * Local writes go to exactly the uuid given. The legacy matched by (visit, type)
 * and updated by the INCOMING uuid, dropping the write. Also the behavioural
 * asymmetries that were kept rather than tidied away.
 */

const VISIT = 'v1';

describe('encounter repository', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
  });

  afterEach(() => ctx.close());

  const rows = () => ctx.db.select().from(encounter).all();
  const row = (uuid: string) =>
    ctx.db.select().from(encounter).where(eq(encounter.uuid, uuid)).get();

  describe('local writes by uuid', () => {
    it("writes the caller's uuid even when the visit already holds that type", () => {
      // The legacy dropped this write; switching it to 'first' lost the caller's obs.
      upsert({ uuid: 'first', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      upsert(
        {
          uuid: 'second',
          visituuid: VISIT,
          encounter_type_uuid: ENCOUNTER_VITALS,
          provider_uuid: 'dr-1',
        },
        db,
      );

      expect(rows()).toHaveLength(2);
      expect(row('second')).toMatchObject({ provider_uuid: 'dr-1' });
      expect(row('first')?.provider_uuid).toBeNull();
    });

    it('leaves a voided encounter alone and writes the new one beside it', () => {
      upsert(
        {
          uuid: 'first',
          visituuid: VISIT,
          encounter_type_uuid: ENCOUNTER_VITALS,
          voided: VOIDED_YES,
        },
        db,
      );
      upsert({ uuid: 'second', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);

      expect(rows()).toHaveLength(2);
      expect(row('first')?.voided).toBe(VOIDED_YES);
      expect(row('second')?.voided).toBe(VOIDED_NO);
    });

    it('writes each SOS insert under its own uuid', () => {
      insertSos({ uuid: 's1', visituuid: VISIT }, db);
      insertSos({ uuid: 's2', visituuid: VISIT }, db);

      expect(rows()).toHaveLength(2);
    });

    it('writes each SOS upsert under its own uuid', () => {
      upsert({ uuid: 's1', visituuid: VISIT, encounter_type_uuid: LCG_SOS }, db);
      upsert({ uuid: 's2', visituuid: VISIT, encounter_type_uuid: LCG_SOS }, db);

      expect(rows()).toHaveLength(2);
    });

    it('writes nothing for an encounter with no type, as the legacy did', () => {
      expect(upsert({ uuid: 'typeless', visituuid: VISIT }, db)).toBe(false);
      expect(upsert({ uuid: 'blank', visituuid: VISIT, encounter_type_uuid: '' }, db)).toBe(false);
      expect(
        upsert({ uuid: 'typed', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db),
      ).toBe(true);

      expect(rows().map((e) => e.uuid)).toEqual(['typed']);
    });

    it('keeps encounters of different types apart', () => {
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      upsert({ uuid: 'e2', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_ADMISSION }, db);

      expect(rows()).toHaveLength(2);
    });

    it('keeps the same type on different visits apart', () => {
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      upsert({ uuid: 'e2', visituuid: 'v2', encounter_type_uuid: ENCOUNTER_VITALS }, db);

      expect(rows()).toHaveLength(2);
    });

    it('keeps the SERVER uuid on a pull, even when a local row of that type exists', () => {
      // The push ack matches on uuid. Re-keying a pulled row to the local one
      // means the server's confirmation never finds it again.
      upsert({ uuid: 'local', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      upsertMany(
        [{ uuid: 'from-server', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }],
        db,
      );

      expect(row('from-server')).toBeDefined();
      expect(row('from-server')?.sync).toBe(SYNC_CLEAN);
    });

    it('insertAdmission writes the uuid it is given on a visit that already holds an Admission', () => {
      upsertMany(
        [
          {
            uuid: 'pulled',
            visituuid: VISIT,
            encounter_type_uuid: ENCOUNTER_ADMISSION,
            provider_uuid: 'dr-1',
          },
        ],
        db,
      );

      insertAdmission(
        { uuid: 'a2', visitUuid: VISIT, providerUuid: 'dr-2', encounterTime: '2026-01-02' },
        db,
      );

      expect(row('a2')).toMatchObject({ provider_uuid: 'dr-2', sync: SYNC_DIRTY });
      expect(row('pulled')).toMatchObject({ provider_uuid: 'dr-1', sync: SYNC_CLEAN });
    });

    it('never un-voids a server-voided encounter', () => {
      upsertMany(
        [
          {
            uuid: 'old',
            visituuid: VISIT,
            encounter_type_uuid: ENCOUNTER_ADMISSION,
            voided: VOIDED_YES,
          },
        ],
        db,
      );

      const uuid = findUuidByVisitAndType(VISIT, ENCOUNTER_ADMISSION, db) ?? 'new';
      insertAdmission(
        { uuid, visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-02' },
        db,
      );

      expect(row('old')?.voided).toBe(VOIDED_YES);
      expect(row('new')?.voided).toBe(VOIDED_NO);
    });

    it('an upsert by an existing uuid writes that row when the visit holds two of the type', () => {
      upsertMany(
        [
          {
            uuid: 'first',
            visituuid: VISIT,
            encounter_type_uuid: ENCOUNTER_VITALS,
            provider_uuid: 'dr-1',
          },
          {
            uuid: 'second',
            visituuid: VISIT,
            encounter_type_uuid: ENCOUNTER_VITALS,
            provider_uuid: 'dr-1',
          },
        ],
        db,
      );

      upsert(
        {
          uuid: 'second',
          visituuid: VISIT,
          encounter_type_uuid: ENCOUNTER_VITALS,
          provider_uuid: 'dr-2',
        },
        db,
      );

      expect(row('second')?.provider_uuid).toBe('dr-2');
      expect(row('first')).toMatchObject({ provider_uuid: 'dr-1', sync: SYNC_CLEAN });
    });
  });

  describe('typed writes', () => {
    it('creates the admission encounter the obs hang off', () => {
      insertAdmission(
        { uuid: 'a1', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' },
        db,
      );

      expect(row('a1')).toMatchObject({
        encounter_type_uuid: ENCOUNTER_ADMISSION,
        sync: SYNC_DIRTY,
      });
    });

    it('creates a timeline card from its name, unsynced, and refuses an unknown name', () => {
      const card = {
        uuid: 'k1',
        visitUuid: VISIT,
        cardName: 'Stage1_Hour1_1',
        encounterTime: '2026-10-26 10:00:00',
        providerUuid: 'prov-1',
        privacyNoticeValue: null,
      };
      insertCard(card, db);

      expect(row('k1')).toMatchObject({
        visituuid: VISIT,
        encounter_type_uuid: STAGE1_HOUR1_1,
        encounter_time: '2026-10-26 10:00:00',
        provider_uuid: 'prov-1',
        privacynotice_value: null,
        voided: 0,
        sync: SYNC_DIRTY,
      });
      expect(() => insertCard({ ...card, uuid: 'k2', cardName: 'Stage9_Hour1_1' }, db)).toThrow('Stage9_Hour1_1');
      expect(row('k2')).toBeUndefined();
    });

    it('marks a visit complete', () => {
      insertVisitComplete(
        { uuid: 'c1', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' },
        db,
      );

      expect(findVisitCompleteUuid(VISIT, db)).toBe('c1');
    });

    // 2026-12-14: Android's insertVisitCompleteEncounterToDb leaves modified_date unset (EncounterDAO 637, commented out).
    // The End Stage completion opts in with 'leaveNull'; the default and every other writer keep the stamp.
    it('stamps modified_date on a visit complete by default, and leaves it NULL only when asked (leaveNull)', () => {
      insertVisitComplete({ uuid: 'c1', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' }, db);
      insertVisitComplete(
        { uuid: 'c2', visitUuid: 'v2', providerUuid: 'dr-1', encounterTime: '2026-01-01', modifiedDate: 'leaveNull' },
        db,
      );

      expect(row('c1')?.modified_date).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/);
      expect(row('c2')?.modified_date).toBeNull();
    });

    it('every other writer still stamps modified_date (admission, upsert, pull, card, SOS, Stage 3 delivery)', () => {
      insertAdmission({ uuid: 'a1', visitUuid: VISIT, providerUuid: 'p', encounterTime: '2026-01-01' }, db);
      upsert({ uuid: 'u1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      upsertMany([{ uuid: 'm1', visituuid: 'v3', encounter_type_uuid: ENCOUNTER_VITALS, modified_date: null }], db);
      insertCard(
        { uuid: 'k1', visitUuid: VISIT, cardName: 'Stage1_Hour1_1', encounterTime: '2026-01-01', providerUuid: 'p', privacyNoticeValue: null },
        db,
      );
      insertSos({ uuid: 's1', visituuid: VISIT }, db);
      insertDeliveryOutcomeStage3({ uuid: 'd1', visituuid: VISIT }, db);

      for (const uuid of ['a1', 'u1', 'm1', 'k1', 's1', 'd1']) expect(row(uuid)?.modified_date).toBeTruthy();
    });

    it('stamps the stage-3 delivery outcome type', () => {
      insertDeliveryOutcomeStage3({ uuid: 'd1', visituuid: VISIT }, db);

      expect(row('d1')?.encounter_type_uuid).toBe(DELIVERY_OUTCOME_STAGE3);
    });

    it('never dedupes the delivery encounter by (visit, type): it keeps the uuid it was given (Android CONFLICT_REPLACE)', () => {
      insertDeliveryOutcomeStage3({ uuid: 'old', visituuid: VISIT, voided: 1 }, db);
      insertDeliveryOutcomeStage3({ uuid: 'new', visituuid: VISIT }, db);

      expect(row('old')?.encounter_type_uuid).toBe(DELIVERY_OUTCOME_STAGE3);
      expect(row('new')?.encounter_type_uuid).toBe(DELIVERY_OUTCOME_STAGE3);
      insertDeliveryOutcomeStage3({ uuid: 'new', visituuid: VISIT, provider_uuid: 'dr-2' }, db);
      expect(row('new')?.provider_uuid).toBe('dr-2'); // same uuid replaces
    });

    it('writes pulled rows clean and local rows dirty', () => {
      upsertMany([{ uuid: 'pulled', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }], db);
      upsert({ uuid: 'local', visituuid: 'v2', encounter_type_uuid: ENCOUNTER_VITALS }, db);

      expect(row('pulled')?.sync).toBe(SYNC_CLEAN);
      expect(row('local')?.sync).toBe(SYNC_DIRTY);
    });

    it('re-arms the dirty flag when an already-pushed encounter is edited', () => {
      // The column default only fires on a fresh INSERT, so without an explicit
      // flag an edit to a clean row stayed clean and was never pushed again.
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      markSynced('e1', db);

      upsert(
        {
          uuid: 'e1',
          visituuid: VISIT,
          encounter_type_uuid: ENCOUNTER_VITALS,
          provider_uuid: 'dr-2',
        },
        db,
      );

      expect(row('e1')?.sync).toBe(SYNC_DIRTY);
      expect(row('e1')?.provider_uuid).toBe('dr-2');
    });

    it('writes SOS and the stage-3 outcome dirty, like every other local write', () => {
      insertSos({ uuid: 's1', visituuid: VISIT }, db);
      insertDeliveryOutcomeStage3({ uuid: 'd1', visituuid: VISIT }, db);

      expect(row('s1')?.sync).toBe(SYNC_DIRTY);
      expect(row('d1')?.sync).toBe(SYNC_DIRTY);
    });

    it('round-trips the dirty flag', () => {
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      markSynced('e1', db);
      expect(row('e1')?.sync).toBe(SYNC_CLEAN);

      markDirty('e1', db);
      expect(row('e1')?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('lookups', () => {
    it('findUuidByVisitAndType SKIPS voided rows, unlike existsByVisitAndType', () => {
      // existsByVisitAndType ports the legacy check and counts voided rows; this is the reuse lookup.
      upsert(
        {
          uuid: 'e1',
          visituuid: VISIT,
          encounter_type_uuid: ENCOUNTER_VITALS,
          voided: VOIDED_YES,
        },
        db,
      );

      expect(existsByVisitAndType(VISIT, ENCOUNTER_VITALS, db)).toBe(true);
      expect(findUuidByVisitAndType(VISIT, ENCOUNTER_VITALS, db)).toBeNull();
    });

    it('reads visit-complete without a voided filter', () => {
      insertVisitComplete(
        { uuid: 'c1', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' },
        db,
      );
      ctx.db.update(encounter).set({ voided: VOIDED_YES }).where(eq(encounter.uuid, 'c1')).run();

      // A voided completion encounter still reads as completed. Legacy behaviour.
      expect(findVisitCompleteUuid(VISIT, db)).toBe('c1');
    });

    it('detects stage 3 by its first encounter', () => {
      expect(isStage3Started(VISIT, db)).toBe(false);
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: STAGE3_HOUR1_1 }, db);

      expect(isStage3Started(VISIT, db)).toBe(true);
    });

    it('finds the latest SOS, newest first', () => {
      insertSos({ uuid: 's1', visituuid: VISIT, encounter_time: '2026-01-01' }, db);
      insertSos({ uuid: 's2', visituuid: VISIT, encounter_time: '2026-06-01' }, db);

      expect(findLatestSosByVisit(VISIT, db)?.uuid).toBe('s2');
    });

    it('finds one encounter by uuid, but not a voided one', () => {
      insertSos({ uuid: 's1', visituuid: VISIT, encounter_time: '2026-01-01' }, db);
      upsert({ uuid: 'v1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS, voided: VOIDED_YES }, db);

      expect(findByUuid('s1', db)?.encounter_type_uuid).toBe(LCG_SOS);
      expect(findByUuid('v1', db)).toBeNull();
      expect(findByUuid('missing', db)).toBeNull();
    });
  });

  describe('timeline reads', () => {
    const seedTimeline = () => {
      upsert(
        {
          uuid: 'vitals',
          visituuid: VISIT,
          encounter_type_uuid: ENCOUNTER_VITALS,
          encounter_time: '2026-01-02',
        },
        db,
      );
      insertAdmission(
        { uuid: 'adm', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' },
        db,
      );
      insertVisitComplete(
        { uuid: 'done', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-03' },
        db,
      );
      insertSos({ uuid: 'sos', visituuid: VISIT, encounter_time: '2026-01-04' }, db);
    };

    it('hides the bookkeeping encounters from the timeline, ascending', () => {
      seedTimeline();

      expect(findTimelineByVisit(VISIT, db).map((e) => e.uuid)).toEqual(['vitals', 'sos']);
    });

    it('hides the Stage 3 delivery encounter from the timeline (it is not a card, as Android)', () => {
      seedTimeline();
      insertDeliveryOutcomeStage3(
        { uuid: 'delivery', visituuid: VISIT, encounter_time: '2026-01-01 09:30:00', provider_uuid: 'dr-1', voided: 0, sync: false },
        db,
      );

      expect(findTimelineByVisit(VISIT, db).map((e) => e.uuid)).toEqual(['vitals', 'sos']);
      expect(findByVisit(VISIT, db).map((e) => e.uuid)).toContain('delivery');
    });

    it('excludes all three bookkeeping types from the latest clinical encounter', () => {
      // SOS is newest, but it is not a clinical encounter.
      seedTimeline();

      expect(findLatestClinicalByVisit(VISIT, db)?.uuid).toBe('vitals');
    });

    it('returns null when a visit has only bookkeeping encounters', () => {
      insertAdmission(
        { uuid: 'adm', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' },
        db,
      );

      expect(findLatestClinicalByVisit(VISIT, db)).toBeNull();
    });

    it('findByVisit keeps the bookkeeping rows and sorts newest first', () => {
      // Deliberately different from findTimelineByVisit; both are live.
      seedTimeline();

      expect(findByVisit(VISIT, db).map((e) => e.uuid)).toEqual([
        'sos',
        'done',
        'vitals',
        'adm',
      ]);
    });

    it('skips voided rows in the timeline', () => {
      seedTimeline();
      ctx.db.update(encounter).set({ voided: VOIDED_YES }).where(eq(encounter.uuid, 'vitals')).run();

      expect(findTimelineByVisit(VISIT, db).map((e) => e.uuid)).toEqual(['sos']);
    });
  });

  describe('dirty read', () => {
    it('excludes typeless encounters, which cannot be pushed', () => {
      upsert({ uuid: 'typed', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      markDirty('typed', db);
      ctx.db.insert(encounter).values({ uuid: 'typeless', visituuid: VISIT }).run();
      ctx.db.insert(encounter).values({ uuid: 'blank', visituuid: VISIT, encounter_type_uuid: '' }).run();

      expect(findUnsynced(db).map((e) => e.uuid)).toEqual(['typed']);
    });

    it('orders findAll newest first', () => {
      upsert({ uuid: 'old', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS, encounter_time: '2026-01-01' }, db);
      upsert({ uuid: 'new', visituuid: 'v2', encounter_type_uuid: ENCOUNTER_VITALS, encounter_time: '2026-06-01' }, db);

      expect(findAll(db).map((e) => e.uuid)).toEqual(['new', 'old']);
    });
  });

  describe('markVoidedFromServer', () => {
    it('voids the row and leaves a dirty flag dirty', () => {
      // The server already has the void. Flipping the flag here would push the
      // row straight back up on the next cycle.
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      markDirty('e1', db);

      markVoidedFromServer('e1', db);

      expect(row('e1')).toMatchObject({ voided: VOIDED_YES, sync: SYNC_DIRTY });
    });

    it('leaves a clean flag clean', () => {
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: ENCOUNTER_VITALS }, db);
      markSynced('e1', db);

      markVoidedFromServer('e1', db);

      expect(row('e1')).toMatchObject({ voided: VOIDED_YES, sync: SYNC_CLEAN });
    });
  });

  describe('stage names', () => {
    // Real encounter types. Names come from constants/encounter now, so there
    // is no dictionary to seed - and these two show the quirk below.
    const HOUR_9 = 'f3641f3f-a83e-47c7-b734-e11be3998836'; // Stage1_Hour9_1
    const HOUR_10 = 'e91e88fe-6282-42c5-93fe-2646b995983d'; // Stage1_Hour10_1

    it('sorts stage names LEXICOGRAPHICALLY, so Hour9 outranks Hour10', () => {
      // Ported verbatim. Changing it to encounter_time changes app behaviour.
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: HOUR_9 }, db);
      upsert({ uuid: 'e2', visituuid: VISIT, encounter_type_uuid: HOUR_10 }, db);

      expect(findCurrentStageName(VISIT, db)).toBe('Stage1_Hour9_1');
    });

    it('returns the latest type name, SOS included', () => {
      // No voided filter and no SOS exclusion here, unlike the clinical read.
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: HOUR_9, encounter_time: '2026-01-01' }, db);
      insertSos({ uuid: 's1', visituuid: VISIT, encounter_time: '2026-06-01' }, db);

      expect(findLatestEncounterTypeName(VISIT, db)).toBe('LCG_SOS');
    });

    it('returns null when the type is not a known encounter type', () => {
      upsert({ uuid: 'e1', visituuid: VISIT, encounter_type_uuid: 'unknown-type' }, db);

      expect(findCurrentStageName(VISIT, db)).toBeNull();
    });
  });

  it('rolls back the admission encounter with the rest of its transaction', () => {
    expect(() =>
      transact((tx) => {
        insertAdmission(
          { uuid: 'a1', visitUuid: VISIT, providerUuid: 'dr-1', encounterTime: '2026-01-01' },
          tx,
        );
        throw new Error('obs write failed');
      }, db),
    ).toThrow('obs write failed');

    expect(rows()).toEqual([]);
  });

  describe('type name lookup', () => {
    it('returns the structured code callers parse for stage and hour', () => {
      // Pure now — no table, no seed. See constants/encounter.
      expect(encounterTypeName(STAGE1_HOUR1_1)).toBe('Stage1_Hour1_1');
    });

    it('returns null for a uuid that is not an encounter type', () => {
      expect(encounterTypeName('missing')).toBeNull();
    });
  });
});
