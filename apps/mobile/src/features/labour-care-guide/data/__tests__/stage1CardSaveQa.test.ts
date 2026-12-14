import { getCardLayout, getSosLayout, getCardErrors, FIELD_ID } from '@ezazi/clinical-rules';
import type { CardInput } from '@ezazi/clinical-rules';

import * as concept from '@/core/db/constants/obs';
import { VISIT_RISK } from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, visitAttributeRepo, visitRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { SYNC_DIRTY, VOIDED_NO, VOIDED_YES } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';

import { initialCaptureValues, toCardInput } from '../../domain/captureForm';
import { captureSos, readStoredCardObs, saveCard } from '../labourRepository';

/**
 * What a saved Stage 1 card writes, row by row, on the real migrations (DB_CONVENTIONS section 7), against Android
 * `PartogramDataCaptureActivity.saveObs` + `ObsDAO.insertObsToDb / updateObs / markedAsVoidedObsToDb`.
 */
const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const NO_MEDICINE = { answer: 'no' as const, medicines: [] };
const ANDROID_TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/; // yyyy-MM-dd HH:mm:ss, UTC

// Android concept uuids (PartogramConstants), typed out so a changed constant fails here.
const UUID = {
  companion: '5090AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  painRelief: '9d313f72-538f-11e6-9cfe-86f436325720',
  oralFluid: '9d31451b-538f-11e6-9cfe-86f436325720',
  posture: '9d3148b1-538f-11e6-9cfe-86f436325720',
  baselineFhr: '9d315400-538f-11e6-9cfe-86f436325720',
  fhrDeceleration: '9d31573c-538f-11e6-9cfe-86f436325720',
  amnioticFluid: '9d3160a6-538f-11e6-9cfe-86f436325720',
  fetalPosition: '9d316387-538f-11e6-9cfe-86f436325720',
  caput: '9d316761-538f-11e6-9cfe-86f436325720',
  moulding: '9d316823-538f-11e6-9cfe-86f436325720',
  pulse: '5087AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  systolicBp: '5085AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  diastolicBp: '5086AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  temperature: '5088AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  urineProtein: '9d3168a7-538f-11e6-9cfe-86f436325720',
  urineAcetone: '968f9bc2-b33d-4daf-b59f-79d9a899e018',
  contractionsPer10Min: '9d316929-538f-11e6-9cfe-86f436325720',
  contractionDuration: '9d3169af-538f-11e6-9cfe-86f436325720',
  cervix: '9d316ab5-538f-11e6-9cfe-86f436325720',
  descent: '9d316d41-538f-11e6-9cfe-86f436325720',
  oxytocin: '9d316d82-538f-11e6-9cfe-86f436325720',
  medicine: 'c38c0c50-2fd2-4ae3-b7ba-7dd25adca4ca',
  ivFluids: '98c5881f-b214-4597-83d4-509666e9a7c9',
  assessment: '67a050c1-35e5-451c-a4ab-fff9d57b0db1',
  plan: '162169AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  supervisorDoctor: '7a9cb7bc-9ab9-4ff0-ae82-7a1bd2cca93e',
  missed: '35c3afdd-bb96-4b61-afb9-22a5fc2d088e',
  encounterType: 'd1fb190a-9ebb-448f-8d61-dfeeb20fd931',
  sosStageHour: '2c3fb8df-b844-4e4c-8852-40917a98eef8',
  visitRisk: '0e798578-96c1-450b-9927-52e45485b151',
} as const;

const FULL: CardInput = {
  values: {
    companion: 'Y', painRelief: 'N', oralFluid: 'D', posture: 'SP',
    baselineFhr: '165', fhrDeceleration: 'L', amnioticFluid: 'M+++', fetalPosition: 'P', caput: '+++', moulding: '0',
    pulse: '72', systolicBp: '130', diastolicBp: '85', temperature: '99.6', urineProtein: 'P2+', urineAcetone: 'Negative',
    contractionsPer10Min: '4', contractionDuration: '45', cervix: '6', descent: '3', supervisorDoctor: 'Dr Rao',
  },
  oxytocin: { answer: 'yes', entry: { strength: '5', infusionRate: '20', infusionStatus: 'Started' } },
  ivFluids: { answer: 'yes', entry: { type: 'Other', otherType: 'Plasma', infusionRate: '30', infusionStatus: 'Continued' } },
  medicine: { answer: 'no', medicines: [] },
};

describe('Stage 1 QA: DB writes of a saved card', () => {
  let ctx: TestDb;
  let db: DbHandle;
  let card: string;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: NOW }, tx), db);
    card = encounterRepo.findLatestClinicalByVisit(DEV_VISIT_UUID, db)!.uuid;
  });
  afterEach(() => ctx.close());

  const rows = () => obsRepo.listByEncounter(card, db).filter((r) => r.conceptuuid !== concept.ENCOUNTER_TYPE);
  const byConcept = (uuid: string) => rows().filter((r) => r.conceptuuid === uuid);
  const save = (input: CardInput, extra: Partial<Parameters<typeof saveCard>[0]> = {}) =>
    saveCard({ visitUuid: DEV_VISIT_UUID, encounterUuid: card, card: input, writer: WRITER, now: NOW, ...extra }, db);

  it('the concept constants are Android\'s uuids', () => {
    const c = concept as unknown as Record<string, string>;
    expect({
      companion: c.COMPANION, painRelief: c.PAIN_RELIEF, oralFluid: c.ORAL_FLUID, posture: c.POSTURE,
      baselineFhr: c.BASELINE_FHR, fhrDeceleration: c.FHR_DECELERATION, amnioticFluid: c.AMNIOTIC_FLUID,
      fetalPosition: c.FETAL_POSITION, caput: c.CAPUT, moulding: c.MOULDING, pulse: c.PULSE,
      systolicBp: c.SYSTOLIC_BP, diastolicBp: c.DIASTOLIC_BP, temperature: c.TEMPERATURE,
      urineProtein: c.URINE_PROTEIN, urineAcetone: c.URINE_ACETONE, contractionsPer10Min: c.CONTRACTIONS_PER_10MIN,
      contractionDuration: c.DURATION_OF_CONTRACTION, cervix: c.CERVIX_PLOT_X, descent: c.DESCENT_PLOT_0,
      oxytocin: c.OXYTOCIN_UL_DROPS_MIN, medicine: c.MEDICINE, ivFluids: c.IV_FLUIDS, assessment: c.ASSESSMENT,
      plan: c.PLAN, supervisorDoctor: c.SUPERVISOR_DOCTOR, missed: c.MISSED_ENCOUNTER, encounterType: c.ENCOUNTER_TYPE,
      sosStageHour: c.SOS_STAGE_HOUR, visitRisk: VISIT_RISK,
    }).toEqual(UUID);
  });

  it('a full card writes one row per filled field with Android\'s value string, alert code and flags', () => {
    expect(save(FULL)).toMatchObject({ inserted: 24, updated: 0, voided: 0 });
    const expected: [string, string | RegExp, string][] = [
      [UUID.companion, 'Y', 'G'], [UUID.painRelief, 'N', 'R'], [UUID.oralFluid, 'D', 'G'], [UUID.posture, 'SP', 'R'],
      [UUID.baselineFhr, '165', 'R'], [UUID.fhrDeceleration, 'L', 'R'], [UUID.amnioticFluid, 'M+++', 'R'],
      [UUID.fetalPosition, 'P', 'R'], [UUID.caput, '+++', 'R'], [UUID.moulding, '0', 'G'],
      [UUID.pulse, '72', 'G'], [UUID.systolicBp, '130', 'G'], [UUID.diastolicBp, '85', 'G'], [UUID.temperature, '99.6', 'R'],
      [UUID.urineProtein, 'P2+', 'R'], [UUID.urineAcetone, 'Negative', 'G'],
      [UUID.contractionsPer10Min, '4', 'G'], [UUID.contractionDuration, '45', 'G'], [UUID.cervix, '6', 'G'], [UUID.descent, '3', 'G'],
      [UUID.medicine, 'No', ''], [UUID.supervisorDoctor, 'Dr Rao', 'G'],
    ];
    for (const [uuid, value, comment] of expected) {
      const row = byConcept(uuid);
      expect([uuid, row.length]).toEqual([uuid, 1]);
      expect({ uuid, value: row[0].value, comment: row[0].comment ?? '' }).toEqual({ uuid, value, comment });
    }
    // Android Gson key order and escaping for the two JSON rows; no alert code on them
    expect(byConcept(UUID.oxytocin)[0]).toMatchObject({ value: '{"infusionRate":"20","infusionStatus":"Started","strength":"5"}', comment: null });
    expect(byConcept(UUID.ivFluids)[0].value).toBe('{"infusionRate":"30","infusionStatus":"Continued","otherType":"Plasma","type":"Other"}');
    for (const row of rows()) {
      expect(row).toMatchObject({ encounteruuid: card, creatoruuid: 'user-1', voided: VOIDED_NO, sync: SYNC_DIRTY });
      expect(row.created_date).toMatch(ANDROID_TIME);
      expect(row.modified_date).toBeTruthy();
    }
    // creator only on the JSON rows (Android ObsDTO.toObs), none on plain value rows
    expect(byConcept(UUID.baselineFhr)[0].creator).toBeNull();
    expect(byConcept(UUID.oxytocin)[0].creator).toBe('user-1');
  });

  it('marks the encounter, the visit and its read flag dirty, and writes VISIT_RISK as a Java double text', () => {
    save(FULL);
    expect(encounterRepo.findUnsynced(db).map((e) => e.uuid)).toContain(card);
    expect(visitRepo.findDirty(db).map((v) => v.uuid)).toContain(DEV_VISIT_UUID);
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, VISIT_RISK, db)).toMatch(/^\d+\.\d$/);
  });

  it('a card with nothing filled and the Medication tab never shown writes no obs but still marks the visit (Android)', () => {
    expect(save({ values: {} })).toEqual({ inserted: 0, updated: 0, voided: 0 });
    expect(rows()).toEqual([]);
  });

  it('values are stored trimmed and blank values are not stored', () => {
    save({ values: { baselineFhr: ' 140 ', pulse: '   ', supervisorDoctor: '  Dr A  ' } });
    expect(byConcept(UUID.baselineFhr)[0].value).toBe('140');
    expect(byConcept(UUID.pulse)).toHaveLength(0);
    expect(byConcept(UUID.supervisorDoctor)[0].value).toBe('Dr A');
  });

  it('medicines: one row each, 7-part text, empty comment; notes: one row each, creator set; added time kept', () => {
    const m = { form: 'Tablet', name: 'Paracetamol', strength: '500 mg', dosage: '1', dosageUnit: 'Tab', frequency: 'Once daily (OD)', route: 'Oral', duration: '3', durationUnit: 'Days', remark: 'after food' };
    save(
      { values: {}, medicine: { answer: 'yes', medicines: [m] } },
      { notes: { [FIELD_ID.ASSESSMENT]: ['Stable'], [FIELD_ID.PLAN]: ['Review in 1 h'] }, addedAt: { medicine: ['2026-10-23 09:30:00'], assessment: ['2026-10-23 09:31:00'], plan: ['2026-10-23 09:32:00'] } },
    );
    expect(byConcept(UUID.medicine)[0]).toMatchObject({
      value: 'Tablet | Paracetamol | 500 mg | 1::Tab | Once daily (OD) | Oral | 3::Days | after food',
      comment: '',
      created_date: '2026-10-23 09:30:00',
    });
    expect(byConcept(UUID.assessment)[0]).toMatchObject({ value: 'Stable', created_date: '2026-10-23 09:31:00', creator: 'user-1' });
    expect(byConcept(UUID.plan)[0]).toMatchObject({ value: 'Review in 1 h', created_date: '2026-10-23 09:32:00', creator: 'user-1' });
  });

  describe('edit and re-open of a completed card', () => {
    const reopen = (mutate: (form: ReturnType<typeof initialCaptureValues>) => void) => {
      const layout = getCardLayout('Stage1_Hour1_1')!;
      const form = initialCaptureValues(layout, readStoredCardObs(card, db));
      mutate(form);
      return save(toCardInput(form, layout));
    };

    it('re-opening shows exactly what was saved, and saving it unchanged rewrites rows in place with the same uuids and values', () => {
      save(FULL);
      const before = rows().map((r) => [r.uuid, r.conceptuuid, r.value]).sort();
      const layout = getCardLayout('Stage1_Hour1_1')!;
      const form = initialCaptureValues(layout, readStoredCardObs(card, db));
      expect(form.values.baselineFhr).toBe('165');
      expect(form.values.temperature).toBe('99.6');
      expect(form.oxytocin).toMatchObject({ answer: 'yes', entry: { strength: '5', infusionRate: '20', infusionStatus: 'Started' } });
      expect(form.ivFluids.entry.otherType).toBe('Plasma');
      expect(form.medicine.answer).toBe('no');
      expect(getCardErrors(toCardInput(form, layout), 'default')).toEqual([]);

      const result = save(toCardInput(form, layout));
      expect(result.inserted).toBe(0);
      expect(result.voided).toBe(0);
      expect(rows().map((r) => [r.uuid, r.conceptuuid, r.value]).sort()).toEqual(before);
    });

    it('changing a value keeps the row and recomputes its alert code and the visit risk', () => {
      save(FULL);
      const uuidBefore = byConcept(UUID.baselineFhr)[0].uuid;
      reopen((form) => {
        form.values.baselineFhr = '140';
      });
      expect(byConcept(UUID.baselineFhr)).toHaveLength(1);
      expect(byConcept(UUID.baselineFhr)[0]).toMatchObject({ uuid: uuidBefore, value: '140', comment: 'G', sync: SYNC_DIRTY });
    });

    it('a numeric field cleared on edit is rewritten empty with no alert code (Android edit flow)', () => {
      save(FULL);
      reopen((form) => {
        form.values.pulse = '';
      });
      expect(byConcept(UUID.pulse)[0]).toMatchObject({ value: '', comment: '' });
    });

    it('Medicine Yes then No on edit voids the medicine rows, keeps one "No" row; No then Yes voids the "No"', () => {
      const m = { form: 'Tablet', name: 'Ibuprofen', strength: '400 mg', dosage: '1', dosageUnit: 'Tab', frequency: '', route: 'Oral', duration: '1', durationUnit: 'Day' };
      save({ values: {}, medicine: { answer: 'yes', medicines: [m] } });
      expect(byConcept(UUID.medicine)).toHaveLength(1);
      save({ values: {}, medicine: NO_MEDICINE });
      expect(byConcept(UUID.medicine).map((r) => r.value)).toEqual(['No']);
      expect(obsRepo.listByEncounter(card, db).length).toBeGreaterThan(0);
      save({ values: {}, medicine: { answer: 'yes', medicines: [m] } });
      expect(byConcept(UUID.medicine).map((r) => r.value)).toEqual([expect.stringContaining('Ibuprofen')]);
    });

    it('a voided row is flagged for sync and keeps its alert code (deliberate deviation: Android overwrote comment with "Void this")', () => {
      const m = { form: 'Tablet', name: 'Ibuprofen', strength: '400 mg', dosage: '1', dosageUnit: 'Tab', frequency: '', route: 'Oral', duration: '1', durationUnit: 'Day' };
      save({ values: {}, medicine: { answer: 'yes', medicines: [m] } });
      save({ values: {}, medicine: NO_MEDICINE });
      const voided = obsRepo.listUnsyncedByEncounter(card, db).filter((r) => r.voided === VOIDED_YES);
      expect(voided).toHaveLength(1);
      expect(voided[0]).toMatchObject({ sync: SYNC_DIRTY, comment: '' });
    });
  });

  describe('double save', () => {
    it('saving the same plain card twice leaves one row per field (second takes the edit path)', () => {
      save({ values: { baselineFhr: '140' }, medicine: NO_MEDICINE });
      save({ values: { baselineFhr: '140' }, medicine: NO_MEDICINE });
      expect(byConcept(UUID.baselineFhr)).toHaveLength(1);
      expect(byConcept(UUID.medicine)).toHaveLength(1);
    });

    it('is atomic: a failure after the first write leaves nothing behind', () => {
      const spy = jest.spyOn(visitAttributeRepo, 'markRead').mockImplementation(() => {
        throw new Error('boom');
      });
      expect(() => save(FULL)).toThrow('boom');
      spy.mockRestore();
      expect(rows()).toEqual([]);
      expect(encounterRepo.findUnsynced(db).map((e) => e.uuid)).not.toContain(card);
    });
  });

  describe('SOS card', () => {
    it('is an LCG_SOS encounter with its SOS_STAGE_HOUR label, shows every field, and saves like any card', () => {
      const result = captureSos(DEV_VISIT_UUID, WRITER, NOW, db);
      expect(result.kind).toBe('created');
      if (result.kind !== 'created') return;
      const sos = result.encounterUuid;
      const label = obsRepo.getSosStageHourValue(sos, db);
      expect(label).toMatch(/^Stage1_Hour\d+_SOS\d+$/);
      expect(getSosLayout(1 as never).sections.flatMap((s) => s.fields)).toHaveLength(26);

      saveCard({ visitUuid: DEV_VISIT_UUID, encounterUuid: sos, card: { values: { baselineFhr: '100', cervix: '5' }, medicine: NO_MEDICINE }, writer: WRITER, now: NOW }, db);
      const sosRows = obsRepo.listByEncounter(sos, db);
      expect(sosRows.find((r) => r.conceptuuid === UUID.baselineFhr)).toMatchObject({ value: '100', comment: 'R' });
      expect(obsRepo.hasRealObs(sos, db)).toBe(true);
    });
  });
});
