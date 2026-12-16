import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { ENCOUNTER_EMERGENCY, ENCOUNTER_VITALS } from '@/core/db/constants/encounter';
import { PROVIDER_ENCOUNTER_ROLE } from '@/core/db/constants/provider';
import { OPENMRS_IDENTIFIER_TYPE } from '@/core/db/constants/wire';
import {
  encounter,
  obs,
  patient,
  patientAttribute,
  visit,
  visitAttribute,
} from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';

import { buildPushData, isEmpty } from '../buildPushData';

/**
 * The push builder against a real in-memory SQLite engine, built from the
 * shipped `drizzle/` journal. Nothing is mocked between the rows and the body:
 * the repositories run their real queries, so a predicate that drifts from the
 * schema fails here rather than on a device.
 *
 * Raw uuid literals are banned under `src/` by eslint's NO_RAW_UUID rule,
 * which excludes the `__tests__` folders.
 */

const LOCATION_UUID = '1a2b3c4d-0000-4000-8000-000000000001';
const VISIT_LOCATION_UUID = '1a2b3c4d-0000-4000-8000-000000000002';

const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const ATTRIBUTE_ONE = '2b3c4d5e-0000-4000-8000-000000000011';
const ATTRIBUTE_TWO = '2b3c4d5e-0000-4000-8000-000000000012';
const ATTRIBUTE_TYPE = '2b3c4d5e-0000-4000-8000-0000000000a1';

const VISIT_UUID = '3c4d5e6f-0000-4000-8000-000000000001';
const VISIT_TYPE_UUID = '3c4d5e6f-0000-4000-8000-0000000000a1';
const VISIT_ATTRIBUTE_UUID = '3c4d5e6f-0000-4000-8000-000000000011';
const VISIT_ATTRIBUTE_TYPE = '3c4d5e6f-0000-4000-8000-0000000000b1';

const ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000001';
const EMERGENCY_ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000002';
const PROVIDER_UUID = '4d5e6f70-0000-4000-8000-0000000000a1';

const OBS_BLANK = '5e6f7081-0000-4000-8000-000000000001';
const OBS_NULL = '5e6f7081-0000-4000-8000-000000000002';
const OBS_FILLED = '5e6f7081-0000-4000-8000-000000000003';
const EMERGENCY_OBS = '5e6f7081-0000-4000-8000-000000000004';
const CONCEPT_UUID = '5e6f7081-0000-4000-8000-0000000000a1';
const OBS_NO_COMMENT = '5e6f7081-0000-4000-8000-000000000005';

/** The body as axios sends it: JSON leaves out a key whose value is undefined. */
function wire<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe('buildPushData', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
  });

  afterEach(() => ctx.close());

  function insertPatient(): void {
    db.insert(patient)
      .values({
        uuid: PATIENT_UUID,
        first_name: 'Asha',
        middle_name: '',
        last_name: 'Patil',
        date_of_birth: '1998-04-28',
        gender: 'F',
        address1: '12 Market Road',
        city_village: 'Sinnar',
        state_province: 'Maharashtra',
        postal_code: '411038',
        country: 'India',
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertVisit(enddate: string | null = null): void {
    db.insert(visit)
      .values({
        uuid: VISIT_UUID,
        patientuuid: PATIENT_UUID,
        startdate: '2026-11-25 09:15:00',
        enddate,
        visit_type_uuid: VISIT_TYPE_UUID,
        locationuuid: VISIT_LOCATION_UUID,
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertEncounter(uuid: string, typeUuid: string): void {
    db.insert(encounter)
      .values({
        uuid,
        visituuid: VISIT_UUID,
        encounter_time: '2026-11-25 09:20:00',
        provider_uuid: PROVIDER_UUID,
        encounter_type_uuid: typeUuid,
        voided: VOIDED_NO,
        sync: SYNC_DIRTY,
      })
      .run();
  }

  function insertObs(
    uuid: string,
    encounterUuid: string,
    value: string | null,
    sync: boolean = SYNC_DIRTY,
  ): void {
    db.insert(obs)
      .values({
        uuid,
        encounteruuid: encounterUuid,
        conceptuuid: CONCEPT_UUID,
        value,
        comment: '',
        voided: VOIDED_NO,
        created_date: '2026-11-25 09:21:00',
        sync,
      })
      .run();
  }

  describe('an emergency encounter', () => {
    beforeEach(() => {
      insertVisit();
      insertEncounter(EMERGENCY_ENCOUNTER_UUID, ENCOUNTER_EMERGENCY);
      // A dirty observation really does sit under it. It must still not travel.
      insertObs(EMERGENCY_OBS, EMERGENCY_ENCOUNTER_UUID, 'ignored');
    });

    it('sends no observations', () => {
      const request = buildPushData(LOCATION_UUID, db);

      expect(request.encounters).toHaveLength(1);
      expect(request.encounters[0].obs).toEqual([]);
    });
  });

  describe('an observation value', () => {
    beforeEach(() => {
      insertVisit();
      insertEncounter(ENCOUNTER_UUID, ENCOUNTER_VITALS);
      insertObs(OBS_BLANK, ENCOUNTER_UUID, '');
      insertObs(OBS_NULL, ENCOUNTER_UUID, null);
    });

    it("pushes an empty string and drops a null", () => {
      // A user clearing a field has to reach the server, so '' travels.
      const request = buildPushData(LOCATION_UUID, db);
      const sent = request.encounters[0].obs;

      expect(sent.map((ob) => ob.uuid)).toEqual([OBS_BLANK]);
      expect(sent[0].value).toBe('');
    });
  });

  describe('a clean parent', () => {
    beforeEach(() => {
      insertPatient();
      db.insert(patientAttribute)
        .values([
          {
            uuid: ATTRIBUTE_ONE,
            patientuuid: PATIENT_UUID,
            person_attribute_type_uuid: ATTRIBUTE_TYPE,
            value: '9876543210',
            sync: SYNC_DIRTY,
          },
          {
            uuid: ATTRIBUTE_TWO,
            patientuuid: PATIENT_UUID,
            person_attribute_type_uuid: ATTRIBUTE_TYPE,
            value: '9123456780',
            sync: SYNC_DIRTY,
          },
        ])
        .run();

      insertVisit();
      insertEncounter(ENCOUNTER_UUID, ENCOUNTER_VITALS);
      insertEncounter(EMERGENCY_ENCOUNTER_UUID, ENCOUNTER_EMERGENCY);
      insertObs(OBS_FILLED, ENCOUNTER_UUID, '120/80');
      insertObs(EMERGENCY_OBS, EMERGENCY_ENCOUNTER_UUID, 'ignored');
    });

    it('does not reach an observation under a CLEAN encounter', () => {
      // Children are read through their parent. This is why the write path has
      // to mark the parent dirty as well.
      db.insert(encounter)
        .values({
          uuid: '6f708192-0000-4000-8000-000000000001',
          visituuid: VISIT_UUID,
          encounter_time: '2026-11-25 09:30:00',
          provider_uuid: PROVIDER_UUID,
          encounter_type_uuid: ENCOUNTER_VITALS,
          voided: VOIDED_NO,
          sync: SYNC_CLEAN,
        })
        .run();
      insertObs('6f708192-0000-4000-8000-000000000011', '6f708192-0000-4000-8000-000000000001', '36.8');

      const request = buildPushData(LOCATION_UUID, db);

      // The clean encounter is absent from the body, so its observation has no
      // way up. That is why the write path marks the parent dirty too.
      expect(request.encounters.map((item) => item.uuid).sort()).toEqual(
        [ENCOUNTER_UUID, EMERGENCY_ENCOUNTER_UUID].sort(),
      );
    });
  });

  describe('a dirty visit', () => {
    beforeEach(() => {
      insertVisit();
      db.insert(visitAttribute)
        .values({
          uuid: VISIT_ATTRIBUTE_UUID,
          visit_uuid: VISIT_UUID,
          visit_attribute_type_uuid: VISIT_ATTRIBUTE_TYPE,
          value: PROVIDER_UUID,
          sync: SYNC_DIRTY,
        })
        .run();
    });

    it('carries its attributes, each with its own uuid', () => {
      const request = buildPushData(LOCATION_UUID, db);

      expect(request.visits).toHaveLength(1);
      expect(request.visits[0].attributes).toEqual([
        {
          uuid: VISIT_ATTRIBUTE_UUID,
          attributeType: VISIT_ATTRIBUTE_TYPE,
          value: PROVIDER_UUID,
        },
      ]);
    });

    it('omits stopDatetime entirely while it is open', () => {
      const request = buildPushData(LOCATION_UUID, db);

      expect('stopDatetime' in request.visits[0]).toBe(false);
    });

    it('sends stopDatetime once it is closed', () => {
      db.delete(visit).run();
      insertVisit('2026-11-25 18:00:00');

      const request = buildPushData(LOCATION_UUID, db);

      expect(request.visits[0].stopDatetime).toBe('2026-11-25 18:00:00');
    });
  });

  describe('the location asymmetry', () => {
    it('gives the encounter the parameter and the visit its own column', () => {
      insertVisit();
      insertEncounter(ENCOUNTER_UUID, ENCOUNTER_VITALS);

      const request = buildPushData(LOCATION_UUID, db);

      expect(request.encounters[0].location).toBe(LOCATION_UUID);
      expect(request.visits[0].location).toBe(VISIT_LOCATION_UUID);
    });
  });

  describe('a dirty patient', () => {
    beforeEach(() => insertPatient());

    it('goes up as a person and a patient that points at it', () => {
      const request = buildPushData(LOCATION_UUID, db);

      expect(request.persons).toHaveLength(1);
      expect(request.persons[0]).toMatchObject({
        uuid: PATIENT_UUID,
        birthdate: '1998-04-28',
        gender: 'F',
      });
      expect(request.persons[0].names[0]).toEqual({
        givenName: 'Asha',
        middleName: '',
        familyName: 'Patil',
      });
      expect(request.patients[0].person).toBe(PATIENT_UUID);
    });

    it('sends each person attribute with its own uuid', () => {
      db.insert(patientAttribute)
        .values({
          uuid: ATTRIBUTE_ONE,
          patientuuid: PATIENT_UUID,
          person_attribute_type_uuid: ATTRIBUTE_TYPE,
          value: '9876543210',
          sync: SYNC_DIRTY,
        })
        .run();

      const request = buildPushData(LOCATION_UUID, db);

      expect(request.persons[0].attributes).toEqual([
        { uuid: ATTRIBUTE_ONE, attributeType: ATTRIBUTE_TYPE, value: '9876543210' },
      ]);
    });

    it('sends an identifier with no value', () => {
      const request = buildPushData(LOCATION_UUID, db);

      expect(request.patients[0].identifiers).toEqual([
        {
          identifierType: OPENMRS_IDENTIFIER_TYPE,
          location: LOCATION_UUID,
          preferred: true,
        },
      ]);
    });
  });

  describe('an encounter provider', () => {
    it("is exactly one entry, carrying the encounter row's own provider", () => {
      insertVisit();
      insertEncounter(ENCOUNTER_UUID, ENCOUNTER_VITALS);

      const request = buildPushData(LOCATION_UUID, db);

      expect(request.encounters[0].encounterProviders).toEqual([
        { encounterRole: PROVIDER_ENCOUNTER_ROLE, provider: PROVIDER_UUID },
      ]);
      expect(request.encounters[0].patient).toBe(PATIENT_UUID);
    });
  });

  describe('a NULL column', () => {
    it('leaves the obs comment and obsDatetime keys out, and still sends a blank comment', () => {
      insertVisit();
      insertEncounter(ENCOUNTER_UUID, ENCOUNTER_VITALS);
      insertObs(OBS_FILLED, ENCOUNTER_UUID, '120/80');
      db.insert(obs)
        .values({
          uuid: OBS_NO_COMMENT,
          encounteruuid: ENCOUNTER_UUID,
          conceptuuid: CONCEPT_UUID,
          value: '36.8',
          sync: SYNC_DIRTY,
        })
        .run();

      const sent = wire(buildPushData(LOCATION_UUID, db)).encounters[0].obs;
      const nullRow = sent.find((ob) => ob.uuid === OBS_NO_COMMENT);

      expect(nullRow).not.toHaveProperty('comment');
      expect(nullRow).not.toHaveProperty('obsDatetime');
      expect(sent.find((ob) => ob.uuid === OBS_FILLED)).toHaveProperty('comment', '');
    });

    it('leaves the encounter keys out', () => {
      // The visit row's patient column is NULL, so the legacy lookup gives null.
      db.insert(visit).values({ uuid: VISIT_UUID, sync: SYNC_CLEAN }).run();
      db.insert(encounter)
        .values({
          uuid: ENCOUNTER_UUID,
          visituuid: VISIT_UUID,
          encounter_type_uuid: ENCOUNTER_VITALS,
          sync: SYNC_DIRTY,
        })
        .run();

      const sent = wire(buildPushData(LOCATION_UUID, db)).encounters[0];

      expect(sent).not.toHaveProperty('encounterDatetime');
      expect(sent).not.toHaveProperty('patient');
      expect(sent.encounterProviders).toStrictEqual([{ encounterRole: PROVIDER_ENCOUNTER_ROLE }]);
    });

    it("leaves the visit key out, and sends patient as '' when no visit row is found", () => {
      db.insert(encounter)
        .values({ uuid: ENCOUNTER_UUID, encounter_type_uuid: ENCOUNTER_VITALS, sync: SYNC_DIRTY })
        .run();

      const sent = wire(buildPushData(LOCATION_UUID, db)).encounters[0];

      expect(sent).not.toHaveProperty('visit');
      expect(sent).toHaveProperty('patient', '');
    });

    it('leaves the visit and visit attribute keys out', () => {
      db.insert(visit).values({ uuid: VISIT_UUID, sync: SYNC_DIRTY }).run();
      db.insert(visitAttribute)
        .values({ uuid: VISIT_ATTRIBUTE_UUID, visit_uuid: VISIT_UUID, sync: SYNC_DIRTY })
        .run();

      expect(wire(buildPushData(LOCATION_UUID, db)).visits).toStrictEqual([
        { uuid: VISIT_UUID, attributes: [{ uuid: VISIT_ATTRIBUTE_UUID }] },
      ]);
    });

    it('leaves the person keys out, and still sends a blank one', () => {
      db.insert(patient).values({ uuid: PATIENT_UUID, middle_name: '', sync: SYNC_DIRTY }).run();
      db.insert(patientAttribute)
        .values({ uuid: ATTRIBUTE_ONE, patientuuid: PATIENT_UUID, sync: SYNC_DIRTY })
        .run();

      expect(wire(buildPushData(LOCATION_UUID, db)).persons).toStrictEqual([
        {
          uuid: PATIENT_UUID,
          names: [{ middleName: '' }],
          addresses: [{}],
          attributes: [{ uuid: ATTRIBUTE_ONE }],
        },
      ]);
    });
  });

  describe('the builder', () => {
    it('writes nothing — every row is still dirty afterwards', () => {
      insertPatient();
      insertVisit();
      insertEncounter(ENCOUNTER_UUID, ENCOUNTER_VITALS);
      insertObs(OBS_FILLED, ENCOUNTER_UUID, '120/80');

      buildPushData(LOCATION_UUID, db);

      expect(db.select().from(patient).get()?.sync).toBe(SYNC_DIRTY);
      expect(db.select().from(visit).get()?.sync).toBe(SYNC_DIRTY);
      expect(db.select().from(encounter).get()?.sync).toBe(SYNC_DIRTY);
      expect(db.select().from(obs).get()?.sync).toBe(SYNC_DIRTY);
    });
  });
});

describe('isEmpty', () => {
  let ctx: TestDb;
  let db: DbHandle;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
  });

  afterEach(() => ctx.close());

  it('is true on an untouched database', () => {
    expect(isEmpty(buildPushData(LOCATION_UUID, db))).toBe(true);
  });

  it('is false once one dirty row exists', () => {
    db.insert(patient).values({ uuid: PATIENT_UUID, sync: SYNC_DIRTY }).run();

    expect(isEmpty(buildPushData(LOCATION_UUID, db))).toBe(false);
  });
});
