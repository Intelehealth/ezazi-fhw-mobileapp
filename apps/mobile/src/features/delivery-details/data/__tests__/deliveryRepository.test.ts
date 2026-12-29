import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { DeliveryInput } from '@ezazi/clinical-rules';

import { DELIVERY_OUTCOME_STAGE3, ENCOUNTER_ADMISSION, encounterTypeName } from '@/core/db/constants/encounter';
import * as concepts from '@/core/db/constants/obs';
import { DECISION_PENDING, VISIT_RISK } from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, patientRepo, visitAttributeRepo, visitRepo } from '@/core/db/repositories';
import { seedDevPatient } from '@/core/db/seeds/devPatient';
import { DEV_PATIENT, DEV_VISIT_UUID } from '@/core/db/seeds/devPatient.data';
import { SYNC_DIRTY } from '@/core/db/syncFlags';
import { transact, type DbHandle } from '@/core/db/tx';
import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { nextDueAtForVisit, scanVisit } from '@/core/services/cardGeneration/scan';
import { utcOffsetMinutesAt } from '@/core/utils/datetime';

import { readDeliveryContext } from '../deliveryReader';
import { saveDelivery } from '../deliveryRepository';

jest.mock('@/core/utils/logger', () => ({ logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const WRITER = { providerUuid: 'provider-1', creatorUuid: 'user-1' };
const MINUTE = 60_000;
const NOW = Date.UTC(2026, 9, 23, 10, 0, 0);
const OPENED = NOW - 5 * MINUTE;

/** The device's wall clock for an instant, as the form stores it: dd/MM/yyyy and HH:mm. */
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
const STILL: DeliveryInput = {
  ...LIVE,
  [F.BIRTH_TYPE]: V.STILLBIRTH,
  [F.STILLBIRTH_TYPE]: V.FRESH,
  [F.APGAR_1_MIN]: null,
  [F.APGAR_5_MIN]: null,
  [F.RESUSCITATION]: null,
  [F.SKIN_TO_SKIN]: null,
  [F.BREASTFED_FIRST_HOUR]: null,
};

describe('delivery repository', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    transact((tx) => seedDevPatient({ providerUuid: WRITER.providerUuid, now: NOW }, tx), db);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    ctx.close();
  });

  const save = (input: DeliveryInput, extra: Partial<Parameters<typeof saveDelivery>[0]> = {}) =>
    saveDelivery({ visitUuid: DEV_VISIT_UUID, input, openedAtMs: OPENED, writer: WRITER, now: NOW, ...extra }, db);
  const deliveryEncounters = () =>
    encounterRepo
      .findByVisit(DEV_VISIT_UUID, db)
      .filter((e) => e.encounter_type_uuid === DELIVERY_OUTCOME_STAGE3)
      .map((e) => encounterRepo.findByUuid(e.uuid, db)!);
  const deliveryObs = () => obsRepo.listByEncounter(deliveryEncounters()[0].uuid, db);
  const conceptOf = (row: { conceptuuid: string | null }) => Object.entries(concepts).find(([, uuid]) => uuid === row.conceptuuid)?.[0];
  const latestName = () => {
    const latest = encounterRepo.findLatestClinicalByVisit(DEV_VISIT_UUID, db);
    return latest?.encounter_type_uuid ? encounterTypeName(latest.encounter_type_uuid) : null;
  };
  const encounterUuids = () => encounterRepo.findByVisit(DEV_VISIT_UUID, db).map((e) => e.uuid);
  /** The newest card: the latest clinical encounter other than the delivery encounter (2026-12-29: no card follows it). */
  const latestCardName = () => {
    const names = encounterRepo
      .findByVisit(DEV_VISIT_UUID, db) // newest first
      .map((e) => (e.encounter_type_uuid ? encounterTypeName(e.encounter_type_uuid) : null));
    return names.find((name) => name?.startsWith('Stage')) ?? null;
  };

  it('saves a Live Birth: the delivery encounter and its obs only (Android also wrote the first postpartum card, Decision Pending and VISIT_RISK; dropped 2026-12-29)', () => {
    const before = encounterUuids();
    const result = save(LIVE);
    expect(result.kind).toBe('saved');

    const [encounter] = deliveryEncounters();
    expect(encounter.encounter_time).toBe('2026-10-23 09:55:00'); // the moment the form was opened
    expect(encounter.provider_uuid).toBe(WRITER.providerUuid);
    expect(encounter.sync).toBe(SYNC_DIRTY);

    const rows = deliveryObs();
    expect(rows.map(conceptOf).sort()).toEqual(
      [
        'DATE_OF_DELIVERY', 'TIME_OF_DELIVERY', 'MODE_OF_DELIVERY', 'PERINEAL_TEAR', 'PLACENTA_MEMBRANE_STATUS',
        'PLACENTA_DELIVERY_DATE', 'PLACENTA_DELIVERY_TIME', 'MEDICATIONS_AMTSL', 'BIRTH_TYPE', 'SEX', 'GESTATION',
        'APGAR_1_MIN', 'APGAR_5_MIN', 'BIRTH_WEIGHT', 'SKIN_CONTACT', 'BREASTFED_FIRSTHOUR', 'CONGENITAL_ANOMALY', 'RESUSCITATION',
      ].sort(),
    );
    const byConcept = (key: string) => rows.find((r) => conceptOf(r) === key)!;
    expect(byConcept('BIRTH_WEIGHT').value).toBe('3100');
    expect(byConcept('MODE_OF_DELIVERY').value).toBe('Normal Vaginal Delivery');
    for (const row of rows) {
      expect(row.sync).toBe(SYNC_DIRTY);
      expect(row.creator).toBeNull(); // Android leaves `creator` unset on delivery obs
      expect(row.creatoruuid).toBe(WRITER.creatorUuid);
      expect(row.comment).toBeNull();
      expect(row.created_date).toBe('2026-10-23 10:00:00');
    }

    // 2026-12-29: no postpartum card is written: the delivery encounter is the only new row, and the last labour card
    // is still the newest card.
    expect(encounterUuids().filter((uuid) => !before.includes(uuid))).toEqual([encounter.uuid]);
    expect(encounterRepo.isStage3Started(DEV_VISIT_UUID, db)).toBe(false);
    expect(latestCardName()).toBe('Stage1_Hour2_2');
    expect(result).not.toHaveProperty('firstCardUuid');

    // 2026-12-29: Decision Pending and VISIT_RISK keep their values from before the save, and the visit is not marked
    // for sync by it (Android rewrote VISIT_RISK '0' and unsynced the visit).
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false');
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, VISIT_RISK, db)).toBeNull();
    expect(visitRepo.findDirty(db).map((v) => v.uuid)).not.toContain(DEV_VISIT_UUID);
  });

  it('a Stillbirth writes only the Stillbirth obs: no APGAR, resuscitation, skin-to-skin or breastfeeding', () => {
    expect(save(STILL).kind).toBe('saved');
    const keys = deliveryObs().map(conceptOf);
    expect(keys).toEqual(expect.arrayContaining(['BIRTH_TYPE', 'BIRTH_WEIGHT', 'CONGENITAL_ANOMALY', 'SEX', 'GESTATION']));
    for (const never of ['APGAR_1_MIN', 'APGAR_5_MIN', 'RESUSCITATION', 'SKIN_CONTACT', 'BREASTFED_FIRSTHOUR']) {
      expect(keys).not.toContain(never);
    }
    expect(deliveryObs().find((r) => conceptOf(r) === 'BIRTH_TYPE')!.value).toBe('Stillbirth-Fresh');
  });

  it('never writes an input the form hides (a stale tear degree after Yes then No)', () => {
    expect(save({ ...LIVE, [F.PERINEAL_TEAR]: V.NO, [F.PERINEAL_TEAR_DEGREE]: 'Second Degree' }).kind).toBe('saved');
    expect(deliveryObs().map(conceptOf)).not.toContain('DEGREE_OF_PERINEAL_TEAR');
  });

  it('writes nothing when the answers are invalid, and says why', () => {
    const result = save({ ...LIVE, [F.SEX]: null });
    expect(result.kind === 'invalid' && result.errors.map((e) => `${e.id}:${e.reason}`)).toEqual([`${F.SEX}:mandatory`]);
    expect(deliveryEncounters()).toHaveLength(0);
    expect(latestName()).toBe('Stage1_Hour2_2');
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, VISIT_RISK, db)).toBeNull();
  });

  it('refuses a delivery at or before the active-labour time (read from the Admission obs)', () => {
    const admission = encounterRepo.findUuidByVisitAndType(DEV_VISIT_UUID, ENCOUNTER_ADMISSION, db)!;
    const active = wall(NOW - 20 * MINUTE); // after the delivery time of NOW - 30 min
    obsRepo.writeAdmissionValues(
      { encounterUuid: admission, creator: 'u', creatorUuid: 'u', values: { [concepts.OBS_ACTIVE_LABOR_DIAGNOSED]: `${active.date} ${active.time}` } },
      db,
    );
    const result = save(LIVE);
    expect(result.kind === 'invalid' && result.errors.map((e) => e.reason)).toEqual(['beforeActiveLabour']);
    expect(deliveryEncounters()).toHaveLength(0);
  });

  it('applies the admin birth weight limits it is given', () => {
    const result = save(LIVE, { birthWeightBounds: { min: 3200, max: 4000 } });
    expect(result.kind === 'invalid' && result.errors.map((e) => `${e.id}:${e.reason}`)).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
  });

  it('a second save writes nothing (double tap): the first one wins', () => {
    expect(save(LIVE).kind).toBe('saved');
    const encounters = encounterRepo.findByVisit(DEV_VISIT_UUID, db).length;
    const obsCount = deliveryObs().length;
    expect(save(LIVE, { now: NOW + MINUTE }).kind).toBe('alreadySaved');
    expect(encounterRepo.findByVisit(DEV_VISIT_UUID, db)).toHaveLength(encounters);
    expect(deliveryObs()).toHaveLength(obsCount);
  });

  it('rolls everything back when a late step fails (Android leaves a half-saved visit)', () => {
    // 2026-12-29: the last step is now the obs write's parent mark (the VISIT_RISK rewrite that failed here is gone).
    jest.spyOn(encounterRepo, 'markDirty').mockImplementation(() => {
      throw new Error('disk full');
    });
    const result = save(LIVE);
    expect(result.kind).toBe('failed');
    expect(deliveryEncounters()).toHaveLength(0);
    expect(obsRepo.hasStage3ObsForVisit(DEV_VISIT_UUID, db)).toBe(false); // the obs inserted before the failure are gone
    expect(latestName()).toBe('Stage1_Hour2_2'); // no Stage 3 card
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, DECISION_PENDING, db)).toBe('false'); // as seeded
    expect(visitAttributeRepo.findValue(DEV_VISIT_UUID, VISIT_RISK, db)).toBeNull();
    jest.restoreAllMocks();
    expect(save(LIVE).kind).toBe('saved'); // the form can simply be saved again
  });

  it('rolls everything back when the obs insert fails (the encounter row must not stay)', () => {
    jest.spyOn(obsRepo, 'insertMany').mockImplementation(() => {
      throw new Error('obs write failed');
    });
    expect(save(LIVE).kind).toBe('failed');
    expect(deliveryEncounters()).toHaveLength(0);
    expect(latestName()).toBe('Stage1_Hour2_2');
    jest.restoreAllMocks();
    expect(save(LIVE).kind).toBe('saved');
  });

  describe('a delivery encounter already on the visit (a half-saved Android visit, a pulled row)', () => {
    const oldRow = (uuid: string, voided: 0 | 1) =>
      encounterRepo.insertDeliveryOutcomeStage3(
        { uuid, visituuid: DEV_VISIT_UUID, encounter_time: '2026-10-23 09:00:00', provider_uuid: 'p', voided, sync: false },
        db,
      );
    // A row is never created voided (ObsInput has no `voided`); a voided one is created, then voided as the capture save does.
    const oldObs = (encounteruuid: string, voided: 0 | 1) => {
      const uuids = obsRepo.insertMany(
        [{ encounteruuid, conceptuuid: concepts.BIRTH_WEIGHT, value: '2900', creator: 'u', creatoruuid: 'u', created_date: '2026-10-23 09:00:00' }],
        db,
      );
      if (voided === 1) obsRepo.markVoided(uuids, db);
      return uuids;
    };
    /** Every delivery obs of the visit must hang off an encounter row that exists. */
    const noOrphans = () => {
      const known = new Set(encounterRepo.findByVisit(DEV_VISIT_UUID, db).map((e) => e.uuid));
      return deliveryEncounters().every((e) => known.has(e.uuid));
    };

    it('saves when the old row is voided: the new obs belong to the new encounter row', () => {
      oldRow('old-voided', 1);
      oldObs('old-voided', 1);
      const result = save(LIVE);
      expect(result.kind).toBe('saved');
      const uuid = result.kind === 'saved' ? result.encounterUuid : '';
      expect(encounterRepo.findByUuid(uuid, db)?.encounter_type_uuid).toBe(DELIVERY_OUTCOME_STAGE3);
      expect(obsRepo.listByEncounter(uuid, db).length).toBeGreaterThan(0);
      expect(noOrphans()).toBe(true);
    });

    it('saves when the old row has no obs', () => {
      oldRow('old-empty', 0);
      const result = save(LIVE);
      expect(result.kind).toBe('saved');
      const uuid = result.kind === 'saved' ? result.encounterUuid : '';
      expect(encounterRepo.findByUuid(uuid, db)).not.toBeNull();
      expect(obsRepo.listByEncounter(uuid, db).length).toBeGreaterThan(0);
      expect(noOrphans()).toBe(true);
    });

    it('is alreadySaved when the old row is not voided and has obs: nothing is written', () => {
      oldRow('old-filled', 0);
      oldObs('old-filled', 0);
      const before = encounterRepo.findByVisit(DEV_VISIT_UUID, db).length;
      expect(save(LIVE).kind).toBe('alreadySaved');
      expect(encounterRepo.findByVisit(DEV_VISIT_UUID, db)).toHaveLength(before);
    });
  });

  it('after the save the card engine leaves the visit alone: no Stage 1/2 card, no Decision Pending, no alarm', () => {
    save(LIVE);
    const afterSave = encounterUuids();
    const later = NOW + 20 * 60 * MINUTE;
    const result = scanVisit(DEV_VISIT_UUID, WRITER, later, db);
    expect(result.cardsCreated).toBe(0);
    expect(result.decisionPendingSet).toBe(0);
    expect(result.nextDueAt).toBeNull();
    // 2026-12-29: the save writes no postpartum card, and the engine adds none: the last labour card stays the newest.
    expect(encounterUuids()).toEqual(afterSave);
    expect(latestCardName()).toBe('Stage1_Hour2_2');
    expect(nextDueAtForVisit(DEV_VISIT_UUID, db)).toBeNull();
  });

  describe('readDeliveryContext', () => {
    it('reads no delivery, no postpartum card and no active-labour time on a fresh visit', () => {
      expect(readDeliveryContext(DEV_VISIT_UUID, db)).toEqual({ activeLabourDiagnosed: null, deliveryExists: false, postpartumStarted: false });
    });

    // TODO(open, mobile module owner): re-enable with the attribute fallback once ATTR_ACTIVE_LABOR_DIAGNOSED has a uuid.
    it.skip('falls back to the patient attribute "Active Labor Diagnosed" when the visit has no Admission obs value (Nepal)', () => {
      const attributeType = 'attr-type-active-labour';
      patientRepo.setPatientAttribute(DEV_PATIENT.uuid, attributeType, '22/10/2026 07:30', db);
      expect(readDeliveryContext(DEV_VISIT_UUID, db).activeLabourDiagnosed).toBe('22/10/2026 07:30');
    });

    it('prefers the Admission obs over the patient attribute', () => {
      const attributeType = 'attr-type-active-labour';
      patientRepo.setPatientAttribute(DEV_PATIENT.uuid, attributeType, '22/10/2026 07:30', db);
      const admission = encounterRepo.findUuidByVisitAndType(DEV_VISIT_UUID, ENCOUNTER_ADMISSION, db)!;
      obsRepo.writeAdmissionValues(
        { encounterUuid: admission, creator: 'u', creatorUuid: 'u', values: { [concepts.OBS_ACTIVE_LABOR_DIAGNOSED]: '23/10/2026 08:15' } },
        db,
      );
      expect(readDeliveryContext(DEV_VISIT_UUID, db).activeLabourDiagnosed).toBe('23/10/2026 08:15');
    });

    it('is null when the attribute type is not synced or the patient has no such attribute', () => {
      expect(readDeliveryContext(DEV_VISIT_UUID, db).activeLabourDiagnosed).toBeNull();
      expect(readDeliveryContext(DEV_VISIT_UUID, db).activeLabourDiagnosed).toBeNull();
    });

    it('reads the active-labour value as stored and sees a saved delivery', () => {
      const admission = encounterRepo.findUuidByVisitAndType(DEV_VISIT_UUID, ENCOUNTER_ADMISSION, db)!;
      obsRepo.writeAdmissionValues(
        { encounterUuid: admission, creator: 'u', creatorUuid: 'u', values: { [concepts.OBS_ACTIVE_LABOR_DIAGNOSED]: '23/10/2026 08:15' } },
        db,
      );
      save(LIVE);
      expect(readDeliveryContext(DEV_VISIT_UUID, db)).toEqual({
        activeLabourDiagnosed: '23/10/2026 08:15',
        deliveryExists: true,
        postpartumStarted: false, // 2026-12-29: the save writes no Stage3_Hour1_1 card
      });
    });
  });
});
