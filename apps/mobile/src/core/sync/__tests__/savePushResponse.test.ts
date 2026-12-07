import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { ENCOUNTER_VITALS } from '@/core/db/constants/encounter';
import { encounter, obs, patient, visit } from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO, VOIDED_YES } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import type * as Push from '@/core/sync/models/push';

import { savePushResponse } from '../savePushResponse';

/**
 * The reply writer against a real in-memory SQLite engine, built from the
 * shipped `drizzle/` journal. Nothing is mocked between the reply and the
 * rows: the repositories run their real statements.
 *
 * What these tests are mostly about is what is NOT written. A row the server
 * did not accept, a row it never named, and every child row must come out of
 * this still dirty — the push loses data by marking clean too eagerly, never
 * by marking clean too rarely.
 *
 * Raw uuid literals are banned under `src/` by eslint's NO_RAW_UUID rule,
 * which excludes the `__tests__` folders.
 */

const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const OTHER_PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000002';

const VISIT_UUID = '3c4d5e6f-0000-4000-8000-000000000001';
const VISIT_TYPE_UUID = '3c4d5e6f-0000-4000-8000-0000000000a1';

const ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000001';
const PROVIDER_UUID = '4d5e6f70-0000-4000-8000-0000000000a1';

const OBS_UUID = '5e6f7081-0000-4000-8000-000000000001';
const CONCEPT_UUID = '5e6f7081-0000-4000-8000-0000000000a1';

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
        db,
      );

      expect(patientRow()).toMatchObject({ sync: SYNC_CLEAN, openmrs_id: 'EZ-10517' });
    });

    it('keeps the id it already holds when the reply carries none', () => {
      // The reply is the only place this app learns the identifier, so an
      // accepted row with no id must not blank the one already stored.
      insertPatient(PATIENT_UUID, 'EZ-10517');

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }), db);

      expect(patientRow()).toMatchObject({ sync: SYNC_CLEAN, openmrs_id: 'EZ-10517' });
    });

    it('stays dirty when the reply names it with the flag false', () => {
      // Accepted is `sync === true` and nothing else. Being in the list is not
      // acceptance.
      insertPatient();

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: false }] }), db);

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
    });

    it('stays dirty when the reply never names it', () => {
      // There is no rejection list. A row the server does not mention is
      // untouched, so it goes again on the next cycle by itself.
      insertPatient();
      insertPatient(OTHER_PATIENT_UUID);

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }), db);

      const rows = db.select().from(patient).all();
      const other = rows.find((row) => row.uuid === OTHER_PATIENT_UUID);

      expect(other?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('a visit', () => {
    it('goes clean when the reply accepts it', () => {
      insertVisit();

      savePushResponse(reply({ visitlist: [{ uuid: VISIT_UUID, sync: true }] }), db);

      expect(visitRow()?.sync).toBe(SYNC_CLEAN);
    });
  });

  describe('an encounter', () => {
    it('goes clean while its observations stay dirty', () => {
      // The reply has no obs list and cannot name an observation. The PULL
      // clears it, when the server sends the row back down. This is the test
      // that proves the children are not this function's to touch.
      insertVisit();
      insertEncounterWithObs();

      savePushResponse(reply({ encounterlist: [{ uuid: ENCOUNTER_UUID, sync: true }] }), db);

      expect(encounterRow()?.sync).toBe(SYNC_CLEAN);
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
        db,
      );

      expect(patientRow()).toMatchObject({ voided: VOIDED_YES, sync: SYNC_DIRTY });
    });

    it('leaves the column alone when the reply omits the field', () => {
      // A local void that has not been pushed yet. `undefined` is not 0, and
      // the reply has no authority to say a record is NOT deleted, so this
      // must not un-void it.
      insertPatient();
      db.update(patient).set({ voided: VOIDED_YES }).run();

      savePushResponse(reply({ patientlist: [{ uuid: PATIENT_UUID, sync: true }] }), db);

      expect(patientRow()).toMatchObject({ voided: VOIDED_YES, sync: SYNC_CLEAN });
    });
  });

  describe('personList', () => {
    it('is read and ignored', () => {
      // A person has no sync flag of its own; it is clean when its patient is.
      insertPatient();

      expect(() =>
        savePushResponse(reply({ personList: [{ uuid: PATIENT_UUID, sync: true }] }), db),
      ).not.toThrow();

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
    });
  });

  describe('a reply with no data', () => {
    it('writes nothing and does not throw', () => {
      // The type says `data` is always there. It is parsed JSON, so it is not.
      // Dereferencing it unguarded is how the legacy takes its sync worker down.
      insertPatient();

      expect(() => savePushResponse({ status: 'OK' } as Push.PushResponse, db)).not.toThrow();

      expect(patientRow()?.sync).toBe(SYNC_DIRTY);
    });
  });
});
