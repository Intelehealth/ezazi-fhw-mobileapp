import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import { VISIT_HOLDER } from '@/core/db/constants/visit';
import { APP_STATE_ID } from '@/core/db/init';
import { getPullCursor, PULL_EPOCH, setPullCursor } from '@/core/db/repositories/appState';
import {
  appState,
  encounter,
  location,
  obs,
  patient,
  patientAttribute,
  provider,
  providerAttribute,
  visit,
  visitAttribute,
} from '@/core/db/schema';
import { SYNC_CLEAN, SYNC_DIRTY, VOIDED_NO, VOIDED_YES } from '@/core/db/syncFlags';
import type { DbHandle } from '@/core/db/tx';
import type { PullData } from '@/core/sync/models/pull/pullDto';
import { logger } from '@/core/utils/logger';

import { savePullData } from '../savePullData';

/**
 * The pull writer against a real in-memory SQLite engine, built from the
 * shipped `drizzle/` journal. Nothing is mocked between the page and the rows:
 * the readers, the mappers and the repositories all run for real.
 *
 * The rows below use the SERVER's keys, the way a page arrives.
 */

const LOCATION_UUID = '708192a3-0000-4000-8000-000000000001';
const PROVIDER_UUID = '6f708192-0000-4000-8000-000000000001';
const PROVIDER_ATTRIBUTE_UUID = '6f708192-0000-4000-8000-0000000000b1';
const PROVIDER_ATTRIBUTE_TYPE_UUID = '6f708192-0000-4000-8000-0000000000c1';
const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const PATIENT_ATTRIBUTE_UUID = '2b3c4d5e-0000-4000-8000-0000000000b1';
const OTHER_PATIENT_ATTRIBUTE_UUID = '2b3c4d5e-0000-4000-8000-0000000000b2';
const PERSON_ATTRIBUTE_TYPE_UUID = '2b3c4d5e-0000-4000-8000-0000000000c1';
const VISIT_UUID = '3c4d5e6f-0000-4000-8000-000000000001';
const VISIT_TYPE_UUID = '3c4d5e6f-0000-4000-8000-0000000000a1';
const VISIT_ATTRIBUTE_UUID = '3c4d5e6f-0000-4000-8000-0000000000b1';
const ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000001';
const ENCOUNTER_TYPE_UUID = '4d5e6f70-0000-4000-8000-0000000000a1';
const OBS_UUID = '5e6f7081-0000-4000-8000-000000000001';
const VOIDED_OBS_UUID = '5e6f7081-0000-4000-8000-000000000002';
const CONCEPT_UUID = '5e6f7081-0000-4000-8000-0000000000a1';

const CURSOR = '2026-12-07 10:00:00 ';

/** One row on each of the nine lists. */
function fullPage(): PullData {
  return {
    pullexecutedtime: CURSOR,
    locationlist: [{ locationuuid: LOCATION_UUID, name: 'PHC', retired: 0 }],
    providerlist: [{ uuid: PROVIDER_UUID, given_name: 'Rita', family_name: 'Rao', voided: 0 }],
    providerAttributeList: [
      {
        uuid: PROVIDER_ATTRIBUTE_UUID,
        provideruuid: PROVIDER_UUID,
        attributetypeuuid: PROVIDER_ATTRIBUTE_TYPE_UUID,
        value: 'Labour ward',
        voided: 0,
      },
    ],
    patientlist: [{ uuid: PATIENT_UUID, firstname: 'Asha', lastname: 'Devi', dead: 0, voided: 0 }],
    patientAttributesList: [
      {
        uuid: PATIENT_ATTRIBUTE_UUID,
        patientuuid: PATIENT_UUID,
        person_attribute_type_uuid: PERSON_ATTRIBUTE_TYPE_UUID,
        value: '25',
      },
    ],
    visitlist: [
      {
        uuid: VISIT_UUID,
        patientuuid: PATIENT_UUID,
        visit_type_uuid: VISIT_TYPE_UUID,
        startdate: '2026-12-01 10:00:00',
        voided: 0,
      },
    ],
    visitAttributeList: [
      {
        uuid: VISIT_ATTRIBUTE_UUID,
        visit_uuid: VISIT_UUID,
        visit_attribute_type_uuid: VISIT_HOLDER,
        value: 'nurse-1',
        voided: 0,
      },
    ],
    encounterlist: [
      {
        uuid: ENCOUNTER_UUID,
        visituuid: VISIT_UUID,
        encounter_type_uuid: ENCOUNTER_TYPE_UUID,
        encounter_time: '2026-12-01T10:00:00Z',
        voided: 0,
      },
    ],
    obslist: [
      {
        uuid: OBS_UUID,
        encounteruuid: ENCOUNTER_UUID,
        conceptuuid: CONCEPT_UUID,
        value: '120',
        creator: 2404,
        obsDatetime: '2026-12-01 10:30:00',
        voided: 0,
      },
    ],
  };
}

function pageWithVoidedObs(): PullData {
  const page = fullPage();
  const voidedObs = { ...page.obslist![0], uuid: VOIDED_OBS_UUID, voided: VOIDED_YES };
  return { ...page, obslist: [...page.obslist!, voidedObs] };
}

describe('savePullData', () => {
  let ctx: TestDb;
  let db: DbHandle;
  let info: jest.SpyInstance;

  beforeEach(async () => {
    ctx = await createTestDb();
    db = ctx.db;
    // `ensureSchema` seeds this row on a device; the test harness does not.
    db.insert(appState).values({ id: APP_STATE_ID }).run();
    info = jest.spyOn(logger, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    info.mockRestore();
    ctx.close();
  });

  /** Row counts for the nine tables, in write order. */
  const counts = () => [
    db.select().from(location).all().length,
    db.select().from(provider).all().length,
    db.select().from(providerAttribute).all().length,
    db.select().from(patient).all().length,
    db.select().from(patientAttribute).all().length,
    db.select().from(visit).all().length,
    db.select().from(visitAttribute).all().length,
    db.select().from(encounter).all().length,
    db.select().from(obs).all().length,
  ];

  it('writes every list of a page', () => {
    savePullData(fullPage(), CURSOR, db);

    expect(counts()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(db.select().from(obs).get()).toMatchObject({
      creator: '2404',
      created_date: '2026-12-01 10:30:00',
    });
  });

  it('moves the cursor when one is passed', () => {
    savePullData(fullPage(), CURSOR, db);

    expect(getPullCursor(db)).toBe(CURSOR);
  });

  it('does not move the cursor when cursor is null, even though the page carries one', () => {
    savePullData(fullPage(), null, db);

    expect(counts()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('rolls back the first eight lists and keeps the cursor when the ninth fails', () => {
    const page = fullPage();
    // sql.js, the test engine, cannot bind a plain object, so the obs insert throws.
    page.obslist = [{ ...page.obslist![0], value: {} }];

    expect(() => savePullData(page, CURSOR, db)).toThrow();

    expect(counts()).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(getPullCursor(db)).toBe(PULL_EPOCH);
  });

  it('a null voided counts as missing: new rows get 0, held rows keep theirs', () => {
    db.insert(encounter)
      .values({ uuid: ENCOUNTER_UUID, voided: VOIDED_YES, sync: SYNC_CLEAN })
      .run();

    const page = fullPage();
    page.patientlist = [{ ...page.patientlist![0], voided: null }];
    page.encounterlist = [{ ...page.encounterlist![0], voided: null }];

    savePullData(page, CURSOR, db);

    expect(db.select().from(patient).get()?.voided).toBe(VOIDED_NO);
    expect(db.select().from(encounter).get()?.voided).toBe(VOIDED_YES);
    expect(getPullCursor(db)).toBe(CURSOR);
  });

  it('treats an absent list as a no-op', () => {
    db.insert(patient)
      .values({ uuid: PATIENT_UUID, first_name: 'Local', voided: VOIDED_NO, sync: SYNC_DIRTY })
      .run();

    const page = fullPage();
    delete page.patientlist;
    savePullData(page, null, db);

    expect(db.select().from(patient).get()).toMatchObject({
      first_name: 'Local',
      sync: SYNC_DIRTY,
    });
  });

  it('writes nothing for an empty page', () => {
    savePullData({}, null, db);

    expect(counts()).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('lands a pulled row clean, over a dirty local copy', () => {
    db.insert(patient)
      .values({ uuid: PATIENT_UUID, first_name: 'Local', voided: VOIDED_NO, sync: SYNC_DIRTY })
      .run();

    savePullData(fullPage(), null, db);

    expect(db.select().from(patient).get()).toMatchObject({ first_name: 'Asha', sync: SYNC_CLEAN });
    expect(db.select().from(visit).get()?.sync).toBe(SYNC_CLEAN);
    expect(db.select().from(obs).get()?.sync).toBe(SYNC_CLEAN);
  });

  it('skips an attribute row its mapper returned null for and writes the rest', () => {
    const page = fullPage();
    page.patientAttributesList = [
      ...page.patientAttributesList!,
      {
        uuid: OTHER_PATIENT_ATTRIBUTE_UUID,
        person_attribute_type_uuid: PERSON_ATTRIBUTE_TYPE_UUID,
        value: '30',
      },
    ];

    savePullData(page, null, db);

    const rows = db.select().from(patientAttribute).all();
    expect(rows.map((r) => r.uuid)).toEqual([PATIENT_ATTRIBUTE_UUID]);
    expect(info).toHaveBeenCalledWith(expect.stringContaining('patientAttributesList'), 1);
  });

  it.each([
    ['locationlist', 'locationuuid'],
    ['providerlist', 'uuid'],
    ['providerAttributeList', 'uuid'],
    ['patientlist', 'uuid'],
    ['patientAttributesList', 'uuid'],
    ['visitlist', 'uuid'],
    ['visitAttributeList', 'uuid'],
    ['encounterlist', 'uuid'],
    ['obslist', 'uuid'],
  ] as const)('drops a %s row with no %s, logs it, and saves the rest', (list, key) => {
    const page = fullPage();
    const keyless = Object.fromEntries(Object.entries(page[list]![0]).filter(([k]) => k !== key));
    page[list] = [keyless, ...page[list]!];

    savePullData(page, CURSOR, db);

    expect(counts()).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(getPullCursor(db)).toBe(CURSOR);
    expect(info).toHaveBeenCalledWith(expect.stringContaining(list), 1);
  });

  it('skips a blank patient attribute value and keeps the one held, as the legacy does', () => {
    savePullData(fullPage(), null, db);
    const page = fullPage();
    page.patientAttributesList = [{ ...page.patientAttributesList![0], value: '  ' }];

    savePullData(page, null, db);

    expect(db.select().from(patientAttribute).get()?.value).toBe('25');
    expect(info).toHaveBeenCalledWith(expect.stringContaining('patientAttributesList'), 1);
  });

  it('clears education and economic status on a pull, whatever the server sends', () => {
    db.insert(patient)
      .values({ uuid: PATIENT_UUID, education_status: 'Local', economic_status: 'Local' })
      .run();
    const page = fullPage();
    page.patientlist = [{ ...page.patientlist![0], education: 'Primary', economic: 'APL' }];

    savePullData(page, null, db);

    expect(db.select().from(patient).get()).toMatchObject({
      education_status: null,
      economic_status: null,
    });
  });

  it('a key the server leaves out clears its column, and never this device\'s own', () => {
    const page1: PullData = {
      providerlist: [{ uuid: PROVIDER_UUID, given_name: 'Rita', family_name: 'Rao', voided: 0 }],
      patientlist: [
        {
          uuid: PATIENT_UUID,
          firstname: 'Asha',
          dateofbirth: 'Jul 13, 2001 12:00:00 AM',
          address2: 'Near Mahendra Cave Road',
          voided: 0,
        },
      ],
      visitlist: [
        {
          uuid: VISIT_UUID,
          patientuuid: PATIENT_UUID,
          startdate: '2026-12-01 10:00:00',
          enddate: '2026-12-02 10:00:00',
          voided: 1,
        },
      ],
      obslist: [
        {
          uuid: OBS_UUID,
          encounteruuid: ENCOUNTER_UUID,
          conceptuuid: CONCEPT_UUID,
          value: '120',
          comment: 'R',
          voided: 0,
        },
      ],
    };
    savePullData(page1, CURSOR, db);

    expect(db.select().from(patient).get()?.date_of_birth).toBe('2001-07-13');

    // Columns no pull DTO carries, set the way this device would.
    db.update(patient).set({ sdw: 'S', patient_photo: '/photo.jpg' }).run();
    db.update(visit)
      .set({ isdownloaded: 'true', issubmitted: 1, modified_date: 'LOCAL' })
      .run();
    db.update(obs).set({ modified_date: 'LOCAL' }).run();
    db.update(provider).set({ imagePath: '/provider.jpg' }).run();

    const page2: PullData = {
      providerlist: [{ uuid: PROVIDER_UUID, given_name: 'Rita', voided: 0 }],
      patientlist: [{ uuid: PATIENT_UUID, firstname: 'Asha', voided: 0 }],
      visitlist: [
        { uuid: VISIT_UUID, patientuuid: PATIENT_UUID, startdate: '2026-12-01 10:00:00' },
      ],
      obslist: [
        {
          uuid: OBS_UUID,
          encounteruuid: ENCOUNTER_UUID,
          conceptuuid: CONCEPT_UUID,
          value: '120',
          voided: 0,
        },
      ],
    };
    savePullData(page2, null, db);

    expect(db.select().from(patient).get()).toMatchObject({
      address2: null,
      date_of_birth: '',
      first_name: 'Asha',
      sdw: 'S',
      patient_photo: '/photo.jpg',
      sync: SYNC_CLEAN,
    });
    expect(db.select().from(visit).get()).toMatchObject({
      enddate: null,
      voided: 1,
      isdownloaded: 'true',
      issubmitted: 1,
      modified_date: 'LOCAL',
      sync: SYNC_CLEAN,
    });
    expect(db.select().from(obs).get()).toMatchObject({
      comment: null,
      modified_date: 'LOCAL',
      sync: SYNC_CLEAN,
    });
    expect(db.select().from(provider).get()).toMatchObject({
      family_name: null,
      imagePath: '/provider.jpg',
    });
  });

  describe('voided obs', () => {
    it('does not store a voided obs on the first sync', () => {
      savePullData(pageWithVoidedObs(), null, db);

      const rows = db.select().from(obs).all();
      expect(rows.map((row) => row.uuid)).toEqual([OBS_UUID]);
    });

    it('stores a voided obs on a later pull', () => {
      setPullCursor(CURSOR, db);

      savePullData(pageWithVoidedObs(), null, db);

      const rows = db.select().from(obs).all();
      expect(rows).toHaveLength(2);
      expect(rows.find((row) => row.uuid === VOIDED_OBS_UUID)).toMatchObject({
        voided: VOIDED_YES,
        sync: SYNC_CLEAN,
      });
    });

    it('voids a stored obs when a later pull re-sends it voided', () => {
      savePullData(fullPage(), CURSOR, db);

      const page = fullPage();
      savePullData({ obslist: [{ ...page.obslist![0], voided: VOIDED_YES }] }, null, db);

      expect(db.select().from(obs).get()).toMatchObject({
        uuid: OBS_UUID,
        voided: VOIDED_YES,
      });
    });
  });
});
