/* eslint-disable no-restricted-syntax -- the Android uuids below are the INDEPENDENT oracle (legacy UuidDictionary), on purpose not imported from core/db/constants */
import { FIELD_ID, STAGE1_OUTCOME, STAGE2_OUTCOME } from '@ezazi/clinical-rules';
import type { EndStage2Details, Stage1OutcomeId, Stage2OutcomeId } from '@ezazi/clinical-rules';

import { encounterTypeName } from '@/core/db/constants/encounter';
import { DECISION_PENDING, VISIT_READ_STATUS } from '@/core/db/constants/visit';
import { encounterRepo, visitAttributeRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';

import { endStage1, endStage2, saveCard } from '../labourRepository';
import { outcomeView } from '../../domain/timelineModel';
import { readTimeline } from '../timelineReader';

/**
 * QA 2026-12-11: End Stage 1 / End Stage 2 write matrix against the legacy Android app (branch whitelabel-master,
 * 4a010a3). Android is the oracle; every uuid and string below is copied from
 *   UuidDictionary.java (REFER_*, MOTHER_DECEASED*, END_2ND_STAGE_OTHER, ENCOUNTER_VISIT_COMPLETE),
 *   CompletedVisitStatus.java (ReferType / MotherDeceased values), strings.xml / strings_ezazi.xml,
 *   EncounterDAO.insertVisitCompleteEncounterToDb (626-650), ObsDAO.insert_Obs (696) / insertObsToDb (242),
 *   VisitCompletionHelper.insertVisitCompleteEncounter (206) / addMotherDeceasedObs (222),
 *   ReferTypeHelper (42-148), CompleteVisitOnEnd2StageDialog.completeVisitWithOtherReferType (144-161).
 */
const A = {
  ENCOUNTER_VISIT_COMPLETE: 'bd1fbfaa-f5fb-4ebd-b75c-564506fc309e',
  REFER_TYPE: '9414cc17-1f97-4a27-8066-17591c11e513',
  REFER_HOSPITAL: '0092c193-8025-4ede-8aab-8a2db731da51',
  REFER_DR_NAME: 'd9625aed-c5ee-4d5c-92b1-ee3782e31ef3',
  REFER_NOTE: '9965063f-ec0c-4a58-bfba-5ca4ac53129c',
  MOTHER_DECEASED: '91c94e0b-b967-4dd0-9eec-75d770af7f5b',
  MOTHER_DECEASED_FLAG: '0a3d26ec-bdb8-4a27-badb-937f730bf89d',
  END_2ND_STAGE_OTHER: 'd319ebbc-5260-4eff-aa3f-2af11b177ec4',
} as const;

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const NOW = Date.UTC(2026, 11, 11, 10, 0, 0);
const REFER = {
  other: 'Refer to other Hospital',
  self: 'Self discharge against Medical Advice',
  cSection: 'Shift to C-Section',
  icu: 'Refer to high dependency unit / ICU',
} as const;

type Row = Record<string, unknown>;

interface Expected {
  /** What Android writes, in insertion order: [concept, value]. */
  obs: [string, string][];
}

interface Case {
  stage: 1 | 2;
  outcome: Stage1OutcomeId | Stage2OutcomeId;
  details: EndStage2Details;
  expected: Expected | 'startStage2' | 'nothing';
}

const HOSPITAL = { hospitalName: 'City Hospital', doctorName: 'Dr Rao', note: 'Needs NICU' };

/** The full matrix: 6 End Stage 1 choices and 7 End Stage 2 choices. */
const CASES: Case[] = [
  { stage: 1, outcome: STAGE1_OUTCOME.MOVE_TO_STAGE2, details: {}, expected: 'startStage2' },
  {
    stage: 1,
    outcome: STAGE1_OUTCOME.REFER_OTHER_HOSPITAL,
    details: HOSPITAL,
    expected: {
      obs: [
        [A.REFER_TYPE, REFER.other],
        [A.REFER_HOSPITAL, 'City Hospital'],
        [A.REFER_DR_NAME, 'Dr Rao'],
        [A.REFER_NOTE, 'Needs NICU'],
      ],
    },
  },
  { stage: 1, outcome: STAGE1_OUTCOME.SELF_DISCHARGE, details: {}, expected: { obs: [[A.REFER_TYPE, REFER.self]] } },
  { stage: 1, outcome: STAGE1_OUTCOME.SHIFT_TO_C_SECTION, details: {}, expected: { obs: [[A.REFER_TYPE, REFER.cSection]] } },
  { stage: 1, outcome: STAGE1_OUTCOME.REFER_TO_ICU, details: {}, expected: { obs: [[A.REFER_TYPE, REFER.icu]] } },
  {
    stage: 1,
    outcome: STAGE1_OUTCOME.MOTHER_DEATH,
    details: { reason: 'Massive PPH' },
    expected: { obs: [[A.MOTHER_DECEASED_FLAG, 'YES'], [A.MOTHER_DECEASED, 'Massive PPH']] },
  },
  { stage: 2, outcome: STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM, details: {}, expected: 'nothing' },
  {
    stage: 2,
    outcome: STAGE2_OUTCOME.REFER_OTHER_HOSPITAL,
    details: HOSPITAL,
    expected: {
      obs: [
        [A.REFER_TYPE, REFER.other],
        [A.REFER_HOSPITAL, 'City Hospital'],
        [A.REFER_DR_NAME, 'Dr Rao'],
        [A.REFER_NOTE, 'Needs NICU'],
      ],
    },
  },
  { stage: 2, outcome: STAGE2_OUTCOME.SELF_DISCHARGE, details: {}, expected: { obs: [[A.REFER_TYPE, REFER.self]] } },
  { stage: 2, outcome: STAGE2_OUTCOME.SHIFT_TO_C_SECTION, details: {}, expected: { obs: [[A.REFER_TYPE, REFER.cSection]] } },
  { stage: 2, outcome: STAGE2_OUTCOME.REFER_TO_ICU, details: {}, expected: { obs: [[A.REFER_TYPE, REFER.icu]] } },
  {
    stage: 2,
    outcome: STAGE2_OUTCOME.MOTHER_DEATH,
    details: { reason: 'Massive PPH' },
    expected: { obs: [[A.MOTHER_DECEASED_FLAG, 'YES'], [A.MOTHER_DECEASED, 'Massive PPH']] },
  },
  {
    stage: 2,
    outcome: STAGE2_OUTCOME.OTHER,
    details: { otherComment: 'Family took her home' },
    expected: { obs: [[A.REFER_TYPE, 'Other'], [A.END_2ND_STAGE_OTHER, 'Family took her home']] },
  },
];

describe('End Stage 1 / End Stage 2: the write matrix against Android', () => {
  let ctx: TestDb;
  let db: DbHandle;

  const all = (sql: string, ...params: unknown[]): Row[] => {
    const statement = ctx.client.prepare(sql);
    statement.bind(params as never[]);
    const rows: Row[] = [];
    while (statement.step()) rows.push(statement.getAsObject() as Row);
    statement.free();
    return rows;
  };
  const one = (sql: string, ...params: unknown[]): Row | undefined => all(sql, ...params)[0];

  /** Every table the End Stage can touch, in a comparable form (rowid order, nothing derived). */
  const dump = () => ({
    encounter: all('SELECT * FROM tbl_encounter ORDER BY rowid'),
    obs: all('SELECT * FROM tbl_obs ORDER BY rowid'),
    visit: all('SELECT * FROM tbl_visit ORDER BY rowid'),
    attr: all('SELECT * FROM tbl_visit_attribute ORDER BY rowid'),
  });

  const run = (c: Case, now = NOW) =>
    c.stage === 1
      ? endStage1(DEV_VISIT_UUID, c.outcome as Stage1OutcomeId, c.details, WRITER, now, db)
      : endStage2(DEV_VISIT_UUID, c.outcome as Stage2OutcomeId, c.details, WRITER, now, db);

  const goToStage2 = () => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW - 60_000, db);

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: NOW }, tx), db);
  });
  afterEach(() => ctx.close());

  describe.each(CASES)('Stage $stage / $outcome', (c) => {
    beforeEach(() => {
      if (c.stage === 2) goToStage2();
    });

    if (c.expected === 'startStage2') {
      it('writes Stage 2 first card (privacy notice "true", NORMAL marker), clears Decision Pending, leaves the visit open', () => {
        visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
        const before = dump();

        expect(run(c).kind).toBe('startStage2');

        const after = dump();
        const added = after.encounter.slice(before.encounter.length);
        expect(added).toHaveLength(1);
        expect(encounterTypeName(added[0].encounter_type_uuid as string)).toBe('Stage2_Hour1_1');
        expect(added[0].modified_date).toBeTruthy(); // a card keeps its stamp, as Android (only VISIT_COMPLETE is left NULL)
        expect(added[0]).toMatchObject({
          visituuid: DEV_VISIT_UUID,
          provider_uuid: WRITER.providerUuid,
          privacynotice_value: 'true', // Android createNewEncounter 1011-1025
          encounter_time: '2026-12-11 10:00:00', // UTC "yyyy-MM-dd HH:mm:ss", now (not back-dated)
          voided: 0,
          sync: 0,
        });
        const marker = after.obs.slice(before.obs.length);
        expect(marker).toHaveLength(1); // only the ENCOUNTER_TYPE marker
        expect(marker[0]).toMatchObject({ encounteruuid: added[0].uuid, value: 'NORMAL', voided: 0, sync: 0, creatoruuid: WRITER.creatorUuid, creator: WRITER.creatorUuid });
        expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false');
        // visit still open, no VISIT_COMPLETE
        expect(one('SELECT enddate FROM tbl_visit WHERE uuid = ?', DEV_VISIT_UUID)?.enddate).toBeNull();
        expect(encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)).toBeNull();
        expect(one('SELECT sync FROM tbl_visit WHERE uuid = ?', DEV_VISIT_UUID)?.sync).toBe(0);
      });
    } else if (c.expected === 'nothing') {
      it('writes nothing at all (the delivery form writes on Save) and reports openDeliveryForm', () => {
        const before = dump();
        expect(run(c)).toEqual({ kind: 'openDeliveryForm' });
        expect(dump()).toEqual(before);
      });
    } else {
      const { obs } = c.expected;
      it('writes the Android VISIT_COMPLETE encounter, in order the Android obs, the end date, read mark and Decision Pending', () => {
        visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
        const before = dump();

        expect(run(c).kind).toBe('completeVisit');

        const after = dump();
        // one encounter: VISIT_COMPLETE, 2 minutes back (Android twoMinutesAgo), provider = session provider
        const added = after.encounter.slice(before.encounter.length);
        expect(added).toHaveLength(1);
        expect(added[0]).toMatchObject({
          encounter_type_uuid: A.ENCOUNTER_VISIT_COMPLETE,
          visituuid: DEV_VISIT_UUID,
          provider_uuid: WRITER.providerUuid,
          encounter_time: '2026-12-11 09:58:00',
          voided: 0,
          sync: 0,
        });
        expect(added[0].privacynotice_value).toBeNull(); // Android never sets it on VISIT_COMPLETE
        // 2026-12-14: nor modified_date (EncounterDAO.insertVisitCompleteEncounterToDb 637 is commented out)
        expect(added[0].modified_date).toBeNull();

        // obs: exactly Android's rows, in Android's order, all under the VISIT_COMPLETE uuid, unvoided and unsynced
        const written = after.obs.slice(before.obs.length);
        expect(written.map((o) => [o.conceptuuid, o.value])).toEqual(obs);
        for (const o of written) {
          expect(o).toMatchObject({ encounteruuid: added[0].uuid, voided: 0, sync: 0, creatoruuid: WRITER.creatorUuid });
          // Kept on purpose (2026-12-14): Android leaves created_date NULL here, but the sync push sends it as obsDatetime
          // and DB_CONVENTIONS section 9 relies on it, so it waits for a sync-owner decision (LABOUR_OPEN_POINTS).
          expect(o.created_date).toBeTruthy();
          expect(o.modified_date).toBeTruthy(); // Android sets it too (insert_Obs / insertObsToDb)
        }
        // nothing else was inserted (no card, no second encounter)
        expect(after.encounter).toHaveLength(before.encounter.length + 1);

        // visit: end date = local now "yyyy-MM-dd'T'HH:mm:ss.SSSZ" (Android currentDateTime), dirty
        const visit = one('SELECT enddate, sync FROM tbl_visit WHERE uuid = ?', DEV_VISIT_UUID)!;
        expect(visit.enddate).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}[+-]\d{4}$/);
        expect(Date.parse(String(visit.enddate).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'))).toBe(NOW);
        expect(visit.sync).toBe(0);

        // attributes: read status "$" dirty (markVisitAsRead), Decision Pending "false" dirty (updateVisitDecisionPendingFlag)
        expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, VISIT_READ_STATUS, db)).toBe('$');
        expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false');
        for (const type of [VISIT_READ_STATUS, DECISION_PENDING]) {
          expect(one('SELECT sync, voided FROM tbl_visit_attribute WHERE visit_uuid = ? AND visit_attribute_type_uuid = ?', DEV_VISIT_UUID, type)).toEqual({ sync: 0, voided: 0 });
        }
      });

      it('the Timeline then shows a completed visit with the Android outcome text; the stage and cards are untouched', () => {
        const stageBefore = readTimeline(DEV_VISIT_UUID, WRITER.providerUuid, db);
        run(c);
        const snapshot = readTimeline(DEV_VISIT_UUID, WRITER.providerUuid, db);

        expect(snapshot.visit.visitComplete).toBe(true);
        expect(snapshot.currentCardName).toBe(stageBefore.currentCardName); // End Stage never changes the stage
        expect(snapshot.cards).toEqual(stageBefore.cards);
        const view = outcomeView(snapshot.outcome);
        const refer = obs.find(([concept]) => concept === A.REFER_TYPE)?.[1];
        if (refer) {
          expect(snapshot.outcome?.outcome).toBe(refer);
          expect(view?.kind).toBe(refer === 'Other' ? 'outcome' : 'mother');
          expect(snapshot.outcome?.otherComment).toBe(refer === 'Other' ? obs[1][1] : null);
        } else {
          expect(snapshot.outcome).toMatchObject({ outcome: 'Mother Death', hasMotherDeceased: true, motherDeceasedReason: 'Massive PPH' });
        }
        // the stored text never carries the on-screen wording
        expect(JSON.stringify(dump().obs)).not.toContain('Maternal Mortality');
      });
    }
  });

  describe('stored values that Android leaves different (real, low-severity discrepancies)', () => {
    // Android: obsDAO.insert_Obs() (self discharge, C-section, ICU, Other, the mother-death flag and reason, the Other comment)
    // sets creator = sessionManager.getCreatorID() and comment = "" (ObsDAO 696-715); the refer-hospital rows go through
    // insertObsToDb() with creator NULL (ReferTypeHelper.createObs sets only creatorUuid) and comment NULL.
    it('FIXED 2026-12-11 REFER-CREATOR: Refer to other Hospital rows keep obs.creator NULL and comment NULL as Android (insertObsToDb)', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.REFER_OTHER_HOSPITAL, HOSPITAL, WRITER, NOW, db);
      const rows = all('SELECT creator, creatoruuid, comment FROM tbl_obs WHERE conceptuuid IN (?, ?, ?, ?)', A.REFER_TYPE, A.REFER_HOSPITAL, A.REFER_DR_NAME, A.REFER_NOTE);
      expect(rows.map((r) => r.creator)).toEqual([null, null, null, null]);
      expect(rows.map((r) => r.comment)).toEqual([null, null, null, null]);
      expect(rows.map((r) => r.creatoruuid)).toEqual(Array(4).fill(WRITER.creatorUuid));
    });

    it('FIXED 2026-12-11 INSERTOBS-COMMENT: insert_Obs rows (self discharge, mother death, Other) carry comment "" and the creator as Android', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      expect(all('SELECT comment, creator FROM tbl_obs WHERE conceptuuid = ?', A.REFER_TYPE)[0]).toEqual({ comment: '', creator: WRITER.creatorUuid });
    });

    it('Stage 2 Mother Death and Other rows carry comment "" and the creator (insert_Obs)', () => {
      goToStage2();
      endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.OTHER, { otherComment: 'Went home' }, WRITER, NOW, db);
      const vc = encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)!;
      const rows = all('SELECT comment, creator FROM tbl_obs WHERE encounteruuid = ?', vc);
      expect(rows).toEqual([
        { comment: '', creator: WRITER.creatorUuid },
        { comment: '', creator: WRITER.creatorUuid },
      ]);
    });

    it('both are harmless for the card engine and the outcome read: comment is no alert code, creatoruuid is set', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      const row = all('SELECT comment, creatoruuid FROM tbl_obs WHERE conceptuuid = ?', A.REFER_TYPE)[0];
      expect(['R', 'Y', 'G']).not.toContain(row.comment);
      expect(row.creatoruuid).toBe(WRITER.creatorUuid);
    });
  });

  describe('date columns (2026-12-14): only the End Stage VISIT_COMPLETE encounter leaves modified_date NULL', () => {
    it('End Stage 1 completion: VISIT_COMPLETE modified_date NULL; a capture save and a Stage 3 delivery row still stamp theirs', () => {
      // a capture save on the due card first: its encounter and obs keep both stamps
      const card = encounterRepo.findLatestClinicalByVisit(DEV_VISIT_UUID, db)!.uuid;
      saveCard(
        {
          visitUuid: DEV_VISIT_UUID,
          encounterUuid: card,
          card: {
            values: { [FIELD_ID.BASELINE_FHR]: '140' },
            [FIELD_ID.OXYTOCIN]: { answer: 'no', entry: {} },
            [FIELD_ID.IV_FLUIDS]: { answer: 'no', entry: {} },
            [FIELD_ID.MEDICINE]: { answer: 'no', medicines: [] },
          },
          writer: WRITER,
          now: NOW,
        },
        db,
      );
      const captured = all('SELECT created_date, modified_date FROM tbl_obs WHERE encounteruuid = ? AND value = ?', card, '140');
      expect(captured).toHaveLength(1);
      expect(captured[0].created_date).toBeTruthy();
      expect(captured[0].modified_date).toBeTruthy();
      expect(one('SELECT modified_date FROM tbl_encounter WHERE uuid = ?', card)?.modified_date).toBeTruthy();

      encounterRepo.insertDeliveryOutcomeStage3({ uuid: 'delivery-1', visituuid: DEV_VISIT_UUID }, db);
      expect(one('SELECT modified_date FROM tbl_encounter WHERE uuid = ?', 'delivery-1')?.modified_date).toBeTruthy();

      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      const vc = encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)!;
      expect(one('SELECT modified_date FROM tbl_encounter WHERE uuid = ?', vc)?.modified_date).toBeNull();
      // the earlier rows are untouched by the completion
      expect(one('SELECT modified_date FROM tbl_encounter WHERE uuid = ?', card)?.modified_date).toBeTruthy();
    });

    it('End Stage 2 Maternal Mortality: VISIT_COMPLETE modified_date NULL', () => {
      goToStage2();
      endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.MOTHER_DEATH, { reason: 'PPH' }, WRITER, NOW, db);
      const vc = encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)!;
      expect(one('SELECT modified_date FROM tbl_encounter WHERE uuid = ?', vc)?.modified_date).toBeNull();
      // the Stage 2 card written by Move to Stage 2 keeps its stamp
      expect(all("SELECT modified_date FROM tbl_encounter WHERE uuid != ? AND visituuid = ?", vc, DEV_VISIT_UUID).every((r) => r.modified_date)).toBe(true);
    });
  });

  describe('details that Android ignores or stores as typed', () => {
    const referObs = (details: EndStage2Details, outcome: Stage1OutcomeId = STAGE1_OUTCOME.REFER_OTHER_HOSPITAL) => {
      endStage1(DEV_VISIT_UUID, outcome, details, WRITER, NOW, db);
      return all('SELECT conceptuuid, value FROM tbl_obs WHERE encounteruuid = ? ORDER BY rowid', encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)!).map((r) => [r.conceptuuid, r.value]);
    };

    it.each([
      ['no details', {}, [[A.REFER_TYPE, REFER.other]]],
      ['only the hospital', { hospitalName: 'H' }, [[A.REFER_TYPE, REFER.other], [A.REFER_HOSPITAL, 'H']]],
      ['only the doctor', { doctorName: 'D' }, [[A.REFER_TYPE, REFER.other], [A.REFER_DR_NAME, 'D']]],
      ['only the note', { note: 'N' }, [[A.REFER_TYPE, REFER.other], [A.REFER_NOTE, 'N']]],
      ['empty strings (the dialog sends these)', { hospitalName: '', doctorName: '', note: '' }, [[A.REFER_TYPE, REFER.other]]],
      // Android: `length() > 0`, no trim: whitespace-only is written, and the value is stored untrimmed
      ['whitespace-only fields are written as typed', { hospitalName: ' ', doctorName: '  ', note: '   ' }, [[A.REFER_TYPE, REFER.other], [A.REFER_HOSPITAL, ' '], [A.REFER_DR_NAME, '  '], [A.REFER_NOTE, '   ']]],
      ['untrimmed text is stored untrimmed', { hospitalName: ' City ' }, [[A.REFER_TYPE, REFER.other], [A.REFER_HOSPITAL, ' City ']]],
    ] as [string, EndStage2Details, [string, string][]][])('Refer to other Hospital, %s', (_name, details, expected) => {
      expect(referObs(details)).toEqual(expected);
    });

    it('hospital, doctor and note are written for Refer to other Hospital only (Android: the other referrals take no details)', () => {
      expect(referObs(HOSPITAL, STAGE1_OUTCOME.SELF_DISCHARGE)).toEqual([[A.REFER_TYPE, REFER.self]]);
    });

    it('a mother-death reason is stored as typed: whitespace-only is accepted (Android length() > 0) and nothing is trimmed', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason: '  PPH  ' }, WRITER, NOW, db);
      expect(all('SELECT value FROM tbl_obs WHERE conceptuuid = ?', A.MOTHER_DECEASED)[0].value).toBe('  PPH  ');
    });

    it('a mother-death reason of up to 300 characters is stored whole', () => {
      const reason = 'A'.repeat(300);
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason }, WRITER, NOW, db);
      expect(all('SELECT value FROM tbl_obs WHERE conceptuuid = ?', A.MOTHER_DECEASED)[0].value).toBe(reason);
    });

    it('the Stage 2 "Other" comment is stored as typed (untrimmed), under REFER_TYPE "Other" + END_2ND_STAGE_OTHER', () => {
      goToStage2();
      endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.OTHER, { otherComment: '  Went home  ' }, WRITER, NOW, db);
      expect(all('SELECT conceptuuid, value FROM tbl_obs WHERE encounteruuid = ? ORDER BY rowid', encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)!).map((r) => [r.conceptuuid, r.value])).toEqual([
        [A.REFER_TYPE, 'Other'],
        [A.END_2ND_STAGE_OTHER, '  Went home  '],
      ]);
    });

    it('an "Other" comment is ignored for every other End Stage 2 outcome (Android reads the box only when no card is picked)', () => {
      goToStage2();
      endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.REFER_TO_ICU, { otherComment: 'stray text' }, WRITER, NOW, db);
      expect(all('SELECT conceptuuid FROM tbl_obs WHERE value = ?', 'stray text')).toEqual([]);
    });
  });

  describe('validation: what is refused, with nothing written', () => {
    it.each([
      ['End Stage 1 Mother Death, no reason', () => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, {}, WRITER, NOW, db), 'reasonRequired'],
      ['End Stage 1 Mother Death, empty reason', () => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason: '' }, WRITER, NOW, db), 'reasonRequired'],
    ])('%s', (_name, act, kind) => {
      const before = dump();
      expect(act()).toEqual({ kind });
      expect(dump()).toEqual(before);
    });

    it.each([
      ['Mother Death, no reason', STAGE2_OUTCOME.MOTHER_DEATH, {}, 'reasonRequired'],
      ['Mother Death, empty reason', STAGE2_OUTCOME.MOTHER_DEATH, { reason: '' }, 'reasonRequired'],
      ['Other, no comment', STAGE2_OUTCOME.OTHER, {}, 'otherCommentRequired'],
      ['Other, empty comment', STAGE2_OUTCOME.OTHER, { otherComment: '' }, 'otherCommentRequired'],
      ['Other, blank comment (spaces)', STAGE2_OUTCOME.OTHER, { otherComment: '   ' }, 'otherCommentRequired'],
      ['Other, blank comment (tab and newline)', STAGE2_OUTCOME.OTHER, { otherComment: '\t\n' }, 'otherCommentRequired'],
    ] as [string, Stage2OutcomeId, EndStage2Details, string][])('End Stage 2 %s', (_name, outcome, details, kind) => {
      goToStage2();
      const before = dump();
      expect(endStage2(DEV_VISIT_UUID, outcome, details, WRITER, NOW, db)).toEqual({ kind });
      expect(dump()).toEqual(before);
    });
  });

  describe('idempotency: a visit is completed once, whatever ends it', () => {
    const FIRSTS: [string, () => unknown][] = [
      ['End Stage 1 referral', () => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db)],
      ['End Stage 1 mother death', () => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'x' }, WRITER, NOW, db)],
    ];
    it.each(FIRSTS)('after %s, every further completion is alreadyCompleted and changes no row', (_name, first) => {
      first();
      const done = dump();
      const attempts = [
        endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.REFER_TO_ICU, {}, WRITER, NOW + 5_000, db),
        endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'again' }, WRITER, NOW + 5_000, db),
        endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.REFER_OTHER_HOSPITAL, HOSPITAL, WRITER, NOW + 5_000, db),
        endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.OTHER, { otherComment: 'again' }, WRITER, NOW + 5_000, db),
        endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.MOTHER_DEATH, { reason: 'again' }, WRITER, NOW + 5_000, db),
      ];
      expect(attempts).toEqual(Array(5).fill({ kind: 'alreadyCompleted' }));
      expect(dump()).toEqual(done);
    });

    it('a Stage 2 completion twice leaves one VISIT_COMPLETE and one outcome, the first one', () => {
      goToStage2();
      endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.SHIFT_TO_C_SECTION, {}, WRITER, NOW, db);
      expect(endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.REFER_TO_ICU, {}, WRITER, NOW, db)).toEqual({ kind: 'alreadyCompleted' });
      expect(all('SELECT value FROM tbl_obs WHERE conceptuuid = ?', A.REFER_TYPE).map((r) => r.value)).toEqual([REFER.cSection]);
      expect(all('SELECT uuid FROM tbl_encounter WHERE encounter_type_uuid = ?', A.ENCOUNTER_VISIT_COMPLETE)).toHaveLength(1);
    });

    it('a voided VISIT_COMPLETE still counts as completed (Android getVisitCompleteEncounterByVisitUUID has no voided filter)', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      ctx.client.run('UPDATE tbl_encounter SET voided = 1 WHERE encounter_type_uuid = ?', [A.ENCOUNTER_VISIT_COMPLETE]);
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.REFER_TO_ICU, {}, WRITER, NOW, db)).toEqual({ kind: 'alreadyCompleted' });
    });

    it('a completion on another visit is not blocked by this visit being complete', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      expect(encounterRepo.findVisitCompleteUuid('another-visit', db)).toBeNull();
    });
  });

  describe('atomicity: a failure midway leaves no partial rows, and a retry works', () => {
    const fail = (sql: string) => ctx.client.run(sql);
    const drop = (name: string) => ctx.client.run(`DROP TRIGGER IF EXISTS ${name}`);

    it.each([
      ['the first obs insert', `CREATE TRIGGER boom BEFORE INSERT ON tbl_obs BEGIN SELECT RAISE(ABORT, 'boom'); END`],
      ['the SECOND obs insert (mother-death reason, after the flag)', `CREATE TRIGGER boom BEFORE INSERT ON tbl_obs WHEN NEW.conceptuuid = '${A.MOTHER_DECEASED}' BEGIN SELECT RAISE(ABORT, 'boom'); END`],
      ['the visit end-date update (after the encounter and obs)', `CREATE TRIGGER boom BEFORE UPDATE OF enddate ON tbl_visit BEGIN SELECT RAISE(ABORT, 'boom'); END`],
      ['the Decision Pending / read attribute update (last step)', `CREATE TRIGGER boom BEFORE UPDATE ON tbl_visit_attribute BEGIN SELECT RAISE(ABORT, 'boom'); END`],
    ])('End Stage 1 Mother Death, failing at %s: nothing is written; after the cause is gone the retry completes once', (_name, trigger) => {
      visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db); // so the last step really writes
      const before = dump();
      fail(trigger);

      expect(() => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'PPH' }, WRITER, NOW, db)).toThrow();
      expect(dump()).toEqual(before);
      expect(encounterRepo.findVisitCompleteUuid(DEV_VISIT_UUID, db)).toBeNull();

      drop('boom');
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOTHER_DEATH, { reason: 'PPH' }, WRITER, NOW, db).kind).toBe('completeVisit');
      expect(all('SELECT uuid FROM tbl_encounter WHERE encounter_type_uuid = ?', A.ENCOUNTER_VISIT_COMPLETE)).toHaveLength(1);
      expect(all('SELECT value FROM tbl_obs WHERE conceptuuid = ?', A.MOTHER_DECEASED)).toHaveLength(1);
    });

    it('End Stage 2 referral failing at the third obs of three (note): nothing is written', () => {
      goToStage2();
      const before = dump();
      fail(`CREATE TRIGGER boom BEFORE INSERT ON tbl_obs WHEN NEW.conceptuuid = '${A.REFER_NOTE}' BEGIN SELECT RAISE(ABORT, 'boom'); END`);
      expect(() => endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.REFER_OTHER_HOSPITAL, HOSPITAL, WRITER, NOW, db)).toThrow();
      expect(dump()).toEqual(before);
    });

    it('End Stage 2 "Other" failing at the comment obs: no REFER_TYPE "Other" is left behind', () => {
      goToStage2();
      const before = dump();
      fail(`CREATE TRIGGER boom BEFORE INSERT ON tbl_obs WHEN NEW.conceptuuid = '${A.END_2ND_STAGE_OTHER}' BEGIN SELECT RAISE(ABORT, 'boom'); END`);
      expect(() => endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.OTHER, { otherComment: 'x' }, WRITER, NOW, db)).toThrow();
      expect(dump()).toEqual(before);
    });

    it('Move to Stage 2 failing at the marker obs: no Stage 2 card without its marker, Decision Pending unchanged', () => {
      visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
      const before = dump();
      fail(`CREATE TRIGGER boom BEFORE INSERT ON tbl_obs BEGIN SELECT RAISE(ABORT, 'boom'); END`);
      expect(() => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW, db)).toThrow();
      expect(dump()).toEqual(before);
    });

    it('Move to Stage 2 failing at the Decision Pending update (after the card): the card is rolled back', () => {
      visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
      const before = dump();
      fail(`CREATE TRIGGER boom BEFORE UPDATE ON tbl_visit_attribute BEGIN SELECT RAISE(ABORT, 'boom'); END`);
      expect(() => endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW, db)).toThrow();
      expect(dump()).toEqual(before);
    });
  });

  describe('hardening gaps below the view model (the view model re-reads stage, holder and completion first)', () => {
    it('FIXED 2026-12-11 MOVE-ON-COMPLETED: Move to Stage 2 on an already completed visit writes nothing', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      const done = dump();
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW + 1_000, db)).toEqual({ kind: 'alreadyCompleted' });
      expect(dump()).toEqual(done);
    });

    it('FIXED 2026-12-11 MOVE-TWICE: Move to Stage 2 twice leaves one Stage 2 first card (the second call writes nothing)', () => {
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW, db);
      const once = dump();
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW + 1_000, db)).toEqual({ kind: 'stage2AlreadyStarted' });
      expect(dump()).toEqual(once);
      const stage2 = all('SELECT e.uuid FROM tbl_encounter e WHERE e.visituuid = ? AND e.encounter_type_uuid = ?', DEV_VISIT_UUID, all('SELECT encounter_type_uuid AS t FROM tbl_encounter ORDER BY rowid DESC LIMIT 1')[0].t);
      expect(stage2).toHaveLength(1);
    });

    it('End Stage 2 outcomes on a visit still in Stage 1 are refused only by the view model (documented, see useTimelineViewModel.endStage.test)', () => {
      expect(endStage2(DEV_VISIT_UUID, STAGE2_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db).kind).toBe('completeVisit');
    });
  });

  describe('DECISION_PENDING when the visit has no such attribute (Android update-only vs RN upsert)', () => {
    it('FIXED 2026-12-11 DECISION-PENDING-ROW: a visit with no DECISION_PENDING row gets none from an End Stage (Android updateVisitAttribute is UPDATE-only)', () => {
      ctx.client.run('DELETE FROM tbl_visit_attribute WHERE visit_uuid = ? AND visit_attribute_type_uuid = ?', [DEV_VISIT_UUID, DECISION_PENDING]);
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBeNull();
    });

    it('Move to Stage 2 on a visit with no DECISION_PENDING row writes the card but no attribute row', () => {
      ctx.client.run('DELETE FROM tbl_visit_attribute WHERE visit_uuid = ? AND visit_attribute_type_uuid = ?', [DEV_VISIT_UUID, DECISION_PENDING]);
      expect(endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.MOVE_TO_STAGE2, {}, WRITER, NOW, db).kind).toBe('startStage2');
      expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBeNull();
    });

    it('an existing DECISION_PENDING "true" is updated to "false" in place (one row, the visit marked for sync)', () => {
      visitAttributeRepo.upsertLocal(DEV_VISIT_UUID, DECISION_PENDING, 'true', db);
      ctx.client.run('UPDATE tbl_visit SET sync = 1 WHERE uuid = ?', [DEV_VISIT_UUID]);
      endStage1(DEV_VISIT_UUID, STAGE1_OUTCOME.SELF_DISCHARGE, {}, WRITER, NOW, db);
      expect(all('SELECT value FROM tbl_visit_attribute WHERE visit_uuid = ? AND visit_attribute_type_uuid = ?', DEV_VISIT_UUID, DECISION_PENDING)).toEqual([{ value: 'false' }]);
      expect(all('SELECT sync FROM tbl_visit WHERE uuid = ?', DEV_VISIT_UUID)[0].sync).toBe(0);
    });
  });
});
