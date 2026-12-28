import '@/core/i18n';
import { RISK_SCORE } from '@ezazi/clinical-rules';
import dayjs from 'dayjs';

import { createTestDb, type TestDb } from '@/core/db/__tests__/helpers/testDb';
import {
  ENCOUNTER_ADMISSION,
  ENCOUNTER_VISIT_COMPLETE,
  LCG_SOS,
  STAGE1_HOUR1_1,
} from '@/core/db/constants/encounter';
import { MISSED_ENCOUNTER, OBS_BED_NUMBER } from '@/core/db/constants/obs';
import { VISIT_RISK } from '@/core/db/constants/visit';
import { obsRepo } from '@/core/db/repositories';
import { encounter, patient, visitAttribute, type Visit } from '@/core/db/schema';
import { VOIDED_YES } from '@/core/db/syncFlags';

import type { RiskCutOffs } from '../../domain/urgency';
import { readHomePatients } from '../homePatients.repository';

/**
 * The read against a real SQLite engine. The visits themselves come from the core
 * active-visits read, so each test hands in the two columns this read uses. The risk
 * cut-offs are the package's base numbers (3.5 and 0.5) unless a test says otherwise.
 */

const visitOf = (uuid: string, patientUuid: string | null) =>
  ({ uuid, patientuuid: patientUuid }) as unknown as Visit;

/** A timestamp on the test day, so encounter times sort as text in the right order. */
const at = (hour: string) => `2026-12-27T${hour}:00:00.000+0000`;

/** Age is worked out from today on every read, so the expectation has to be too. */
const ageOf = (dateOfBirth: string) => dayjs().diff(dayjs(dateOfBirth), 'year');

const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('readHomePatients', () => {
  let ctx: TestDb;

  beforeEach(async () => {
    ctx = await createTestDb();
  });

  afterEach(() => ctx.close());

  const addPatient = (uuid: string, fields: Partial<typeof patient.$inferInsert> = {}) =>
    ctx.db
      .insert(patient)
      .values({ uuid, first_name: 'Asha', last_name: 'Patil', ...fields })
      .run();

  const addEncounter = (uuid: string, visitUuid: string, type: string, time: string) =>
    ctx.db
      .insert(encounter)
      .values({ uuid, visituuid: visitUuid, encounter_type_uuid: type, encounter_time: time })
      .run();

  /** One observation on the encounter, so it has something filled in. */
  const fill = (encounterUuid: string, conceptUuid = 'concept-a') =>
    obsRepo.insert({ encounteruuid: encounterUuid, conceptuuid: conceptUuid, value: '1' }, ctx.db);

  const setRisk = (visitUuid: string, value: string) =>
    ctx.db
      .insert(visitAttribute)
      .values({
        uuid: `risk-${visitUuid}`,
        visit_uuid: visitUuid,
        visit_attribute_type_uuid: VISIT_RISK,
        value,
      })
      .run();

  /** The bed, as Pregnancy Details stores it: an obs under the visit's Admission encounter. */
  const setBed = (visitUuid: string, bed: string) => {
    addEncounter(`adm-${visitUuid}`, visitUuid, ENCOUNTER_ADMISSION, at('08'));
    obsRepo.insert(
      { encounteruuid: `adm-${visitUuid}`, conceptuuid: OBS_BED_NUMBER, value: bed },
      ctx.db,
    );
  };

  it('gives one card per visit: the visit uuid, first and last name, ID, age and bed', () => {
    addPatient('patient-1', {
      first_name: 'Asha',
      middle_name: 'Rani',
      last_name: 'Patil',
      openmrs_id: '1002AB-7',
      date_of_birth: '1998-04-28',
    });
    setBed('visit-1', '12');

    expect(readHomePatients([visitOf('visit-1', 'patient-1')], RISK_SCORE, ctx.db)).toEqual([
      {
        id: 'visit-1',
        name: 'Asha Patil',
        openmrsId: 'ID-1002AB-7',
        age: ageOf('1998-04-28'),
        bedNumber: '12',
      },
    ]);
  });

  it('leaves out the ID and the age when the patient has none', () => {
    addPatient('patient-1', { openmrs_id: null, date_of_birth: null });
    addPatient('patient-2', { openmrs_id: '', date_of_birth: '' });

    expect(
      readHomePatients(
        [visitOf('visit-1', 'patient-1'), visitOf('visit-2', 'patient-2')],
        RISK_SCORE,
        ctx.db,
      ),
    ).toEqual([
      { id: 'visit-1', name: 'Asha Patil', bedNumber: 'NA' },
      { id: 'visit-2', name: 'Asha Patil', bedNumber: 'NA' },
    ]);
  });

  // As the legacy card (ActivePatientAdapter.java:42-45).
  it('shows NA when the visit has no bed, or a blank one', () => {
    addPatient('patient-1');
    addPatient('patient-2');
    setBed('visit-2', '  ');

    const rows = readHomePatients(
      [visitOf('visit-1', 'patient-1'), visitOf('visit-2', 'patient-2')],
      RISK_SCORE,
      ctx.db,
    );

    expect(rows.map((row) => row.bedNumber)).toEqual(['NA', 'NA']);
  });

  // Search's Ongoing tab leaves these out too, so the two lists hold the same visits.
  it('leaves out a visit whose patient is missing or voided', () => {
    addPatient('patient-1');
    addPatient('patient-2', { voided: VOIDED_YES });

    const rows = readHomePatients(
      [
        visitOf('visit-1', 'patient-1'),
        visitOf('visit-2', 'patient-2'),
        visitOf('visit-3', 'patient-3'),
        visitOf('visit-4', null),
      ],
      RISK_SCORE,
      ctx.db,
    );

    expect(ids(rows)).toEqual(['visit-1']);
  });

  describe('the order: the legacy rule, most urgent first', () => {
    beforeEach(() => {
      for (const n of ['1', '2', '3', '4']) addPatient(`patient-${n}`);
    });

    // Handed in newest start first, as the core active-visits read gives them.
    const order = (cutOffs: RiskCutOffs = RISK_SCORE) =>
      ids(
        readHomePatients(
          ['1', '2', '3', '4'].map((n) => visitOf(`visit-${n}`, `patient-${n}`)),
          cutOffs,
          ctx.db,
        ),
      );

    it('puts an empty latest card first, then risk above 3.5, then 0.5 or more, then the rest', () => {
      setRisk('visit-2', '1.0');
      setRisk('visit-3', '3.6');
      addEncounter('card-4', 'visit-4', STAGE1_HOUR1_1, at('09'));

      expect(order()).toEqual(['visit-4', 'visit-3', 'visit-2', 'visit-1']);
    });

    it('keeps the newest-start-first order between visits of the same level', () => {
      setRisk('visit-1', '2.0');
      setRisk('visit-2', '3.5'); // not above 3.5, so level 2 like visit-1
      setRisk('visit-3', '0.5');
      setRisk('visit-4', '9.0');

      expect(order()).toEqual(['visit-4', 'visit-1', 'visit-2', 'visit-3']);
    });

    // A client profile, or the admin config once it is turned on, may move the cut-offs.
    it('orders by the risk cut-offs it is given', () => {
      setRisk('visit-1', '2.0');
      setRisk('visit-2', '3.8'); // level 3 under the base numbers, level 2 under these

      expect(order({ highAbove: 4, mediumFrom: 0.5 })).toEqual([
        'visit-1',
        'visit-2',
        'visit-3',
        'visit-4',
      ]);
    });

    it('looks only at the latest card', () => {
      // visit-2: an empty card, then a filled one. visit-3: the other way round.
      addEncounter('card-2a', 'visit-2', STAGE1_HOUR1_1, at('09'));
      addEncounter('card-2b', 'visit-2', STAGE1_HOUR1_1, at('10'));
      fill('card-2b');
      addEncounter('card-3a', 'visit-3', STAGE1_HOUR1_1, at('09'));
      fill('card-3a');
      addEncounter('card-3b', 'visit-3', STAGE1_HOUR1_1, at('10'));

      expect(order()).toEqual(['visit-3', 'visit-1', 'visit-2', 'visit-4']);
    });

    // The legacy's latest card leaves out exactly these two (PatientQueryBuilder.java:100-102).
    it('does not take an Admission or Visit Complete encounter as the latest card', () => {
      addEncounter('card-2', 'visit-2', STAGE1_HOUR1_1, at('09'));
      fill('card-2');
      addEncounter('done-2', 'visit-2', ENCOUNTER_VISIT_COMPLETE, at('11'));
      addEncounter('adm-3', 'visit-3', ENCOUNTER_ADMISSION, at('11'));

      expect(order()).toEqual(['visit-1', 'visit-2', 'visit-3', 'visit-4']);
    });

    // As the legacy's checkObsExistsOrNot, which leaves out only two metadata concepts.
    it('counts a card with only a missed marker as filled', () => {
      addEncounter('card-2', 'visit-2', STAGE1_HOUR1_1, at('09'));
      fill('card-2', MISSED_ENCOUNTER);

      expect(order()).toEqual(['visit-1', 'visit-2', 'visit-3', 'visit-4']);
    });

    it('takes an empty SOS card as the latest card', () => {
      addEncounter('card-3', 'visit-3', STAGE1_HOUR1_1, at('09'));
      fill('card-3');
      addEncounter('sos-3', 'visit-3', LCG_SOS, at('10'));

      expect(order()).toEqual(['visit-3', 'visit-1', 'visit-2', 'visit-4']);
    });
  });
});
