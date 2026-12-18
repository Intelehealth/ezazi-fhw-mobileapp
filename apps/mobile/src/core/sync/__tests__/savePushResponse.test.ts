import { eq } from 'drizzle-orm';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { patientRepo } from '@/core/db/repositories';
import { ENCOUNTER_VITALS } from '@/core/db/constants/encounter';
import { encounter, obs, patient, patientAttribute, visit, visitAttribute } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO, VOIDED_YES } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import type * as Push from '@/core/sync/models/push';

import { buildPushData } from '../buildPushData';
import { savePushResponse } from '../savePushResponse';

/**
 * The reply writer against a real in-memory SQLite engine, built from the
 * shipped `drizzle/` journal. Nothing is mocked between the reply and the
 * rows: the repositories run their real statements.
 *
 * What these tests are mostly about is what is NOT written. A row the server
 * did not accept, a row it never named, and a child row the request did not
 * carry must come out of this still dirty — the push loses data by marking
 * clean too eagerly, never by marking clean too rarely.
 *
 * Raw uuid literals are banned under `src/` by eslint's NO_RAW_UUID rule,
 * which excludes the `__tests__` folders.
 */

const LOCATION_UUID = '1a2b3c4d-0000-4000-8000-000000000001';

const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const OTHER_PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000002';
const PATIENT_ATTRIBUTE_UUID = '2b3c4d5e-0000-4000-8000-000000000011';
const LATE_PATIENT_ATTRIBUTE_UUID = '2b3c4d5e-0000-4000-8000-000000000012';
const PATIENT_ATTRIBUTE_TYPE = '2b3c4d5e-0000-4000-8000-0000000000a1';
const OTHER_PATIENT_ATTRIBUTE_TYPE = '2b3c4d5e-0000-4000-8000-0000000000a2';

const VISIT_UUID = '3c4d5e6f-0000-4000-8000-000000000001';
const VISIT_TYPE_UUID = '3c4d5e6f-0000-4000-8000-0000000000a1';
const VISIT_ATTRIBUTE_UUID = '3c4d5e6f-0000-4000-8000-000000000011';
const LATE_VISIT_ATTRIBUTE_UUID = '3c4d5e6f-0000-4000-8000-000000000012';
const VISIT_ATTRIBUTE_TYPE = '3c4d5e6f-0000-4000-8000-0000000000b1';
const OTHER_VISIT_ATTRIBUTE_TYPE = '3c4d5e6f-0000-4000-8000-0000000000b2';

const ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000001';
const PROVIDER_UUID = '4d5e6f70-0000-4000-8000-0000000000a1';

const OBS_UUID = '5e6f7081-0000-4000-8000-000000000001';
const LATE_OBS_UUID = '5e6f7081-0000-4000-8000-000000000002';
const CONCEPT_UUID = '5e6f7081-0000-4000-8000-0000000000a1';

const NOTHING_SENT: Push.PushRequest = { patients: [], persons: [], visits: [], encounters: [] };

/** The envelope, so each test writes only the list it is about. */
function reply(data: Push.PushResponseData): Push.PushResponse {
  return { status: 'OK', data };
}

describe('savePushResponse', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
  });

  afterEach(() => ctx.close());

  const patientRow = () => db.select().from(patient).get();
  const visitRow = () => db.select().from(visit).get();
  const encounterRow = () => db.select().from(encounter).get();
  const obsRow = () => db.select().from(obs).get();
  const visitAttributeRow = (uuid: string) =>
    db.select().from(visitAttribute).where(eq(visitAttribute.uuid, uuid)).get();
  const patientAttributeRow = (uuid: string) =>
    db.select().from(patientAttribute).where(eq(patientAttribute.uuid, uuid)).get();

  function insertPatient(uuid = PATIENT_UUID, openmrsId: string | null = null): void {
    db.insert(patient)
      .values({
        uuid,
        first_name: 'Asha',
        last_name: 'Patil',
        openmrs_id: openmrsId,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertVisit(): void {
    db.insert(visit)
      .values({
        uuid: VISIT_UUID,
        patientuuid: PATIENT_UUID,
        startdate: '2026-11-25 09:15:00',
        visit_type_uuid: VISIT_TYPE_UUID,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertPatientAttribute(uuid: string, typeUuid: string, value: string): void {
    db.insert(patientAttribute)
      .values({
        uuid,
        patientuuid: PATIENT_UUID,
        person_attribute_type_uuid: typeUuid,
        value,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertVisitAttribute(uuid: string, typeUuid: string, value: string): void {
    db.insert(visitAttribute)
      .values({
        uuid,
        visit_uuid: VISIT_UUID,
        visit_attribute_type_uuid: typeUuid,
        value,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertEncounterWithObs(): void {
    db.insert(encounter)
      .values({
        uuid: ENCOUNTER_UUID,
        visituuid: VISIT_UUID,
        encounter_time: '2026-11-25 09:20:00',
        provider_uuid: PROVIDER_UUID,
        encounter_type_uuid: ENCOUNTER_VITALS,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      })
      .run();

    db.insert(obs)
      .values({
        uuid: OBS_UUID,
        encounteruuid: ENCOUNTER_UUID,
        conceptuuid: CONCEPT_UUID,
        value: '120/80',
        comment: '',
        voided: VOIDED_NO,
        created_date: '2026-11-25 09:21:00',
        sync: SYNC_DIRTY,
      })
      .run();
  }

  describe('a patient', () => {
    it('goes clean and takes the server id when the reply accepts it', () => {
      insertPatient();

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true, openmrs_id: 'EZ-10517' }] }),
        NOTHING_SENT,
        db,
      );

      expect(patientRow()).toMatchObject({ sync: SYNC_CLEAN, openmrs_id: 'EZ-10517' });
    });

    it('blanks the id it holds when the reply carries none, as the legacy does', () => {
      // `PatientsDAO.java:565` writes the reply's id, null included; the pull brings it back.
      insertPatient(PATIENT_UUID, 'EZ-10517');

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }),
        NOTHING_SENT,
        db,
      );

      expect(patientRow()).toMatchObject({ sync: SYNC_CLEAN, openmrs_id: null });
    });

    it('stays dirty when the reply names it with the flag false', () => {
      // Accepted is `sync === true` and nothing else. Being in the list is not
      // acceptance.
      insertPatient();

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: false }] }),
        NOTHING_SENT,
        db,
      );

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
    });

    it('takes the server id even when the reply does not accept it', () => {
      // The legacy writes the id on every row the reply names (`SyncDAO.java:584`).
      insertPatient();

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: false, openmrs_id: 'EZ-10517' }] }),
        NOTHING_SENT,
        db,
      );

      expect(patientRow()).toMatchObject({ sync: SYNC_DIRTY, openmrs_id: 'EZ-10517' });
    });

    it('stays dirty when the reply never names it', () => {
      // There is no rejection list. A row the server does not mention is
      // untouched, so it goes again on the next cycle by itself.
      insertPatient();
      insertPatient(OTHER_PATIENT_UUID);

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }),
        NOTHING_SENT,
        db,
      );

      const rows = db.select().from(patient).all();
      const other = rows.find((row) => row.uuid === OTHER_PATIENT_UUID);

      expect(other?.sync).toBe(SYNC_DIRTY);
    });

    it('clears the attribute rows it carried', () => {
      insertPatient();
      insertPatientAttribute(PATIENT_ATTRIBUTE_UUID, PATIENT_ATTRIBUTE_TYPE, '9876543210');
      const sent = buildPushData(LOCATION_UUID, db);

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }), sent, db);

      expect(patientAttributeRow(PATIENT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_CLEAN);
    });

    it('leaves an attribute row written after the request was built dirty', () => {
      insertPatient();
      insertPatientAttribute(PATIENT_ATTRIBUTE_UUID, PATIENT_ATTRIBUTE_TYPE, '9876543210');
      const sent = buildPushData(LOCATION_UUID, db);
      insertPatientAttribute(
        LATE_PATIENT_ATTRIBUTE_UUID,
        OTHER_PATIENT_ATTRIBUTE_TYPE,
        '9123456780',
      );

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }), sent, db);

      expect(patientAttributeRow(PATIENT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_CLEAN);
      expect(patientAttributeRow(LATE_PATIENT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_DIRTY);
    });

    it('keeps its attribute rows dirty when the reply does not accept it', () => {
      insertPatient();
      insertPatientAttribute(PATIENT_ATTRIBUTE_UUID, PATIENT_ATTRIBUTE_TYPE, '9876543210');
      const sent = buildPushData(LOCATION_UUID, db);

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: false }] }), sent, db);

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
      expect(patientAttributeRow(PATIENT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('a visit', () => {
    it('goes clean when the reply accepts it', () => {
      insertVisit();

      savePushResponse(reply({ visitlist: [{ uuid: VISIT_UUID, sync: true }] }), NOTHING_SENT, db);

      expect(visitRow()?.sync).toBe(SYNC_CLEAN);
    });

    it('clears the attribute rows it carried', () => {
      insertVisit();
      insertVisitAttribute(VISIT_ATTRIBUTE_UUID, VISIT_ATTRIBUTE_TYPE, '3');
      const sent = buildPushData(LOCATION_UUID, db);

      savePushResponse(reply({ visitlist: [{ uuid: VISIT_UUID, sync: true }] }), sent, db);

      expect(visitAttributeRow(VISIT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_CLEAN);
    });

    it('leaves an attribute row written after the request was built dirty', () => {
      insertVisit();
      insertVisitAttribute(VISIT_ATTRIBUTE_UUID, VISIT_ATTRIBUTE_TYPE, '3');
      const sent = buildPushData(LOCATION_UUID, db);
      insertVisitAttribute(LATE_VISIT_ATTRIBUTE_UUID, OTHER_VISIT_ATTRIBUTE_TYPE, 'true');

      savePushResponse(reply({ visitlist: [{ uuid: VISIT_UUID, sync: true }] }), sent, db);

      expect(visitAttributeRow(VISIT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_CLEAN);
      expect(visitAttributeRow(LATE_VISIT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_DIRTY);
    });

    it('keeps its attribute rows dirty when the reply does not accept it', () => {
      insertVisit();
      insertVisitAttribute(VISIT_ATTRIBUTE_UUID, VISIT_ATTRIBUTE_TYPE, '3');
      const sent = buildPushData(LOCATION_UUID, db);

      savePushResponse(reply({ visitlist: [{ uuid: VISIT_UUID, sync: false }] }), sent, db);

      expect(visitRow()?.sync).toBe(SYNC_DIRTY);
      expect(visitAttributeRow(VISIT_ATTRIBUTE_UUID)?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('an encounter', () => {
    it('goes clean and leaves the obs it carried dirty, as the legacy does', () => {
      insertVisit();
      insertEncounterWithObs();
      const sent = buildPushData(LOCATION_UUID, db);

      savePushResponse(reply({ encounterlist: [{ uuid: ENCOUNTER_UUID, sync: true }] }), sent, db);

      expect(encounterRow()?.sync).toBe(SYNC_CLEAN);
      // The pull marks them clean (`ObsDAO.java:105`).
      expect(obsRow()?.sync).toBe(SYNC_DIRTY);
    });

    it('leaves an obs saved after the request was built dirty', () => {
      insertVisit();
      insertEncounterWithObs();
      const sent = buildPushData(LOCATION_UUID, db);
      db.insert(obs)
        .values({
          uuid: LATE_OBS_UUID,
          encounteruuid: ENCOUNTER_UUID,
          conceptuuid: CONCEPT_UUID,
          value: '37.0',
          comment: '',
          voided: VOIDED_NO,
          created_date: '2026-11-25 09:25:00',
          sync: SYNC_DIRTY,
        })
        .run();

      savePushResponse(reply({ encounterlist: [{ uuid: ENCOUNTER_UUID, sync: true }] }), sent, db);

      const rows = db.select().from(obs).all();

      expect(rows.find((row) => row.uuid === OBS_UUID)?.sync).toBe(SYNC_DIRTY);
      expect(rows.find((row) => row.uuid === LATE_OBS_UUID)?.sync).toBe(SYNC_DIRTY);
    });

    it('leaves an obs edited during the wait dirty, with its new value', () => {
      insertVisit();
      insertEncounterWithObs();
      const sent = buildPushData(LOCATION_UUID, db);
      db.update(obs).set({ value: '130/85' }).where(eq(obs.uuid, OBS_UUID)).run();

      savePushResponse(reply({ encounterlist: [{ uuid: ENCOUNTER_UUID, sync: true }] }), sent, db);

      expect(obsRow()).toMatchObject({ value: '130/85', sync: SYNC_DIRTY });
    });

    it('keeps its obs dirty when the reply does not accept it', () => {
      insertVisit();
      insertEncounterWithObs();
      const sent = buildPushData(LOCATION_UUID, db);

      savePushResponse(reply({ encounterlist: [{ uuid: ENCOUNTER_UUID, sync: false }] }), sent, db);

      expect(encounterRow()?.sync).toBe(SYNC_DIRTY);
      expect(obsRow()?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('voided', () => {
    it('voids a row the server did not accept, and leaves it dirty', () => {
      // The two halves are independent: the server holds the record as
      // deleted, and it has not taken our copy of it.
      insertPatient();

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: false, voided: 1 }] }),
        NOTHING_SENT,
        db,
      );

      expect(patientRow()).toMatchObject({ voided: VOIDED_YES, sync: SYNC_DIRTY });
    });

    it('leaves the column alone when the reply omits the field', () => {
      // A row the server voided earlier. `undefined` is not 0, and the reply
      // has no authority to say a record is NOT deleted, so this must not
      // un-void it.
      insertPatient();
      db.update(patient).set({ voided: VOIDED_YES }).run();

      savePushResponse(
        reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }),
        NOTHING_SENT,
        db,
      );

      expect(patientRow()).toMatchObject({ voided: VOIDED_YES, sync: SYNC_CLEAN });
    });
  });

  describe('personList', () => {
    it('is read and ignored', () => {
      // A person has no sync flag of its own; it is clean when its patient is.
      insertPatient();

      expect(() =>
        savePushResponse(
          reply({ personList: [{ uuid: PATIENT_UUID, sync: true }] }),
          NOTHING_SENT,
          db,
        ),
      ).not.toThrow();

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('a row that fails', () => {
    it('is skipped whole, and the rows after it are still saved', () => {
      insertPatient();
      insertPatient(OTHER_PATIENT_UUID);
      const spy = jest.spyOn(patientRepo, 'markPatientSynced').mockImplementationOnce(() => {
        throw new Error('row failed');
      });

      savePushResponse(
        reply({
          patientlist: [
            { uuid: PATIENT_UUID, sync: true, voided: 1 },
            { uuid: OTHER_PATIENT_UUID, sync: true },
          ],
        }),
        NOTHING_SENT,
        db,
      );
      // jest.config.js does not restore mocks on its own.
      spy.mockRestore();

      const rows = db.select().from(patient).all();
      expect(rows.find((row) => row.uuid === PATIENT_UUID)).toMatchObject({
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      });
      expect(rows.find((row) => row.uuid === OTHER_PATIENT_UUID)?.sync).toBe(SYNC_CLEAN);
    });
  });

  describe('a reply with no data', () => {
    it('writes nothing and does not throw', () => {
      // The type says `data` is always there. It is parsed JSON, so it is not.
      // The legacy's periodic push counts that as failed (`SyncDAO.java:564-572`).
      insertPatient();

      expect(() =>
        savePushResponse({ status: 'OK' } as Push.PushResponse, NOTHING_SENT, db),
      ).not.toThrow();

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
    });
  });
});
