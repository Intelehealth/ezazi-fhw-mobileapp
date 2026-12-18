import { eq } from 'drizzle-orm';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { ENCOUNTER_ADMISSION } from '@/core/db/constants/encounter';
import {
  OBS_ADMISSION_DATE,
  OBS_ADMISSION_TIME,
  OBS_PARITY,
  OBS_RISK_FACTORS,
} from '@/core/db/constants/obs';
import {
  DECISION_PENDING,
  VISIT_DR_SPECIALITY,
  VISIT_HOLDER,
  VISIT_READ_STATUS,
  VISIT_TELEMEDICINE,
} from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, visitRepo } from '@/core/db/repositories';
import { encounter, obs, visit, visitAttribute } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';

import { recordAdmission, type RecordAdmissionInput } from '../admissionWrites';

/**
 * The Admission save against a real SQLite engine. The clock is fixed, so
 * every UTC stamp is known. Minted uuids are never asserted by value.
 */

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const PROVIDER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const LOCATION_UUID = 'bbbbbbbb-cccc-4ddd-8eee-ffffffffffff';
const OPEN_VISIT_UUID = '1a2b3c4d-5e6f-4a70-8b81-92a3b4c5d6e7';
const ADMISSION_UUID = '2b3c4d5e-6f70-4a81-9c92-a3b4c5d6e7f8';

const NOW = new Date('2026-12-12T03:04:05.000Z');
const NOW_UTC = '2026-12-12 03:04:05';
const PULLED_AT = '2026-12-11T08:00:00.000+0530';

const VALUES: RecordAdmissionInput['values'] = {
  [OBS_ADMISSION_DATE]: '12/12/2026',
  [OBS_ADMISSION_TIME]: '08:30 ',
  [OBS_PARITY]: '1,0',
  [OBS_RISK_FACTORS]: 'None',
};

function input(overrides: Partial<RecordAdmissionInput> = {}): RecordAdmissionInput {
  return {
    patientUuid: PATIENT_UUID,
    providerUuid: PROVIDER_UUID,
    locationUuid: LOCATION_UUID,
    values: VALUES,
    ...overrides,
  };
}

describe('recordAdmission', () => {
  let ctx: TestDb;
  let db: DbHandle;

  const visits = () => db.select().from(visit).all();
  const visitRow = (uuid: string) => db.select().from(visit).where(eq(visit.uuid, uuid)).get();
  const encountersOn = (visitUuid: string) =>
    db.select().from(encounter).where(eq(encounter.visituuid, visitUuid)).all();

  /** An open visit as a pull leaves it: clean, with the server's modified_date. */
  const seedOpenVisit = () =>
    visitRepo.upsertManyFromServer(
      [
        {
          uuid: OPEN_VISIT_UUID,
          patientuuid: PATIENT_UUID,
          startdate: '2026-12-11 02:30:00',
          modified_date: PULLED_AT,
        },
      ],
      db,
    );

  /** A live Admission encounter on the open visit, as a pull leaves it. */
  const seedAdmissionEncounter = () =>
    encounterRepo.upsertMany(
      [
        {
          uuid: ADMISSION_UUID,
          visituuid: OPEN_VISIT_UUID,
          encounter_type_uuid: ENCOUNTER_ADMISSION,
          provider_uuid: 'dr-old',
          encounter_time: '2026-12-11 02:30:00',
          voided: VOIDED_NO,
        },
      ],
      db,
    );

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    jest.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    jest.useRealTimers();
    ctx.close();
  });

  describe('with no open visit', () => {
    it('creates the visit and returns its uuid', () => {
      const visitUuid = recordAdmission(input(), db);

      expect(visits()).toHaveLength(1);
      expect(visitRow(visitUuid)).toMatchObject({
        patientuuid: PATIENT_UUID,
        visit_type_uuid: VISIT_TELEMEDICINE,
        locationuuid: LOCATION_UUID,
        creator: PROVIDER_UUID,
        enddate: null,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      });
    });

    it('stamps startdate in UTC as yyyy-MM-dd HH:mm:ss', () => {
      const visitUuid = recordAdmission(input(), db);

      expect(visitRow(visitUuid)?.startdate).toBe(NOW_UTC);
    });

    it('writes the four visit attributes in legacy order, each dirty', () => {
      const visitUuid = recordAdmission(input(), db);

      const rows = db
        .select()
        .from(visitAttribute)
        .where(eq(visitAttribute.visit_uuid, visitUuid))
        .all();
      // The stored bytes, spelled out: the server and the Active list match on them.
      expect(rows.map((row) => [row.visit_attribute_type_uuid, row.value])).toEqual([
        [VISIT_DR_SPECIALITY, 'Obstetrician & Gynecologist'],
        [VISIT_HOLDER, PROVIDER_UUID],
        [VISIT_READ_STATUS, '$'],
        [DECISION_PENDING, 'false'],
      ]);
      expect(rows.every((row) => row.sync === SYNC_DIRTY && row.voided === VOIDED_NO)).toBe(true);
    });

    it('writes one Admission encounter on the new visit, stamped now in UTC', () => {
      const visitUuid = recordAdmission(input(), db);

      const rows = encountersOn(visitUuid);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        encounter_type_uuid: ENCOUNTER_ADMISSION,
        provider_uuid: PROVIDER_UUID,
        encounter_time: NOW_UTC,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      });
    });

    it('writes the values as obs under that encounter, created by the provider', () => {
      const visitUuid = recordAdmission(input(), db);

      expect(obsRepo.getAdmissionValues(visitUuid, db)).toEqual(VALUES);
      const [admission] = encountersOn(visitUuid);
      const rows = db.select().from(obs).where(eq(obs.encounteruuid, admission.uuid)).all();
      expect(rows).toHaveLength(Object.keys(VALUES).length);
      for (const row of rows) {
        expect(row).toMatchObject({
          creator: PROVIDER_UUID,
          creatoruuid: PROVIDER_UUID,
          created_date: NOW_UTC,
          voided: VOIDED_NO,
          sync: SYNC_DIRTY,
        });
      }
    });
  });

  describe('with an open visit', () => {
    it('returns that visit and creates no other', () => {
      seedOpenVisit();

      expect(recordAdmission(input(), db)).toBe(OPEN_VISIT_UUID);
      expect(visits().map((row) => row.uuid)).toEqual([OPEN_VISIT_UUID]);
    });

    it('writes the encounter and obs to it, and leaves the visit row alone', () => {
      seedOpenVisit();

      recordAdmission(input(), db);

      expect(visitRow(OPEN_VISIT_UUID)).toMatchObject({
        sync: SYNC_CLEAN,
        modified_date: PULLED_AT,
      });
      expect(db.select().from(visitAttribute).all()).toEqual([]);
      expect(encountersOn(OPEN_VISIT_UUID)).toHaveLength(1);
      expect(obsRepo.getAdmissionValues(OPEN_VISIT_UUID, db)).toEqual(VALUES);
    });

    it('reuses the live Admission encounter rather than minting one', () => {
      seedOpenVisit();
      seedAdmissionEncounter();

      recordAdmission(input(), db);

      const rows = encountersOn(OPEN_VISIT_UUID);
      expect(rows.map((row) => row.uuid)).toEqual([ADMISSION_UUID]);
      // Re-stamped with this save's time and provider, as the legacy update did.
      expect(rows[0]).toMatchObject({
        provider_uuid: PROVIDER_UUID,
        encounter_time: NOW_UTC,
        sync: SYNC_DIRTY,
      });
      const parents = db.select({ encounteruuid: obs.encounteruuid }).from(obs).all();
      expect(new Set(parents.map((row) => row.encounteruuid))).toEqual(new Set([ADMISSION_UUID]));
    });

    it('a second save keeps one visit, four attributes and one encounter; the newest values win', () => {
      const first = recordAdmission(input(), db);
      // getAdmissionValues orders by created_date, so the second save must be later.
      jest.setSystemTime(new Date('2026-12-12T03:10:00.000Z'));

      const second = recordAdmission(input({ values: { ...VALUES, [OBS_PARITY]: '2,0' } }), db);

      expect(second).toBe(first);
      expect(visits()).toHaveLength(1);
      expect(db.select().from(visitAttribute).all()).toHaveLength(4);
      expect(encountersOn(first)).toHaveLength(1);
      expect(obsRepo.getAdmissionValues(first, db)[OBS_PARITY]).toBe('2,0');
    });
  });

  describe('one transaction', () => {
    /** Makes the last write, the obs, throw. */
    const failObs = () =>
      jest.spyOn(obsRepo, 'writeAdmissionValues').mockImplementation(() => {
        throw new Error('x');
      });

    it('leaves no visit, attribute or encounter when the obs write fails', () => {
      const spy = failObs();

      // Synchronous, so it throws rather than rejects.
      expect(() => recordAdmission(input(), db)).toThrow('x');
      // jest.config.js does not restore mocks on its own.
      spy.mockRestore();

      expect(visits()).toEqual([]);
      expect(db.select().from(visitAttribute).all()).toEqual([]);
      expect(db.select().from(encounter).all()).toEqual([]);
      expect(db.select().from(obs).all()).toEqual([]);
    });

    it("leaves an open visit's encounter as it was when the obs write fails", () => {
      seedOpenVisit();
      seedAdmissionEncounter();
      const spy = failObs();

      expect(() => recordAdmission(input(), db)).toThrow('x');
      spy.mockRestore();

      expect(encountersOn(OPEN_VISIT_UUID)[0]).toMatchObject({
        provider_uuid: 'dr-old',
        sync: SYNC_CLEAN,
      });
    });
  });
});
