import type { EncounterDTO } from '@/core/sync/models/pull/encounterDto';
import type { LocationDTO } from '@/core/sync/models/pull/locationDto';
import type { ObsDTO } from '@/core/sync/models/pull/obsDto';
import type { PatientAttributesDTO } from '@/core/sync/models/pull/patientAttributesDto';
import type { PatientDTO } from '@/core/sync/models/pull/patientDto';
import type { ProviderAttributeListDTO } from '@/core/sync/models/pull/providerAttributeListDto';
import type { ProviderDTO } from '@/core/sync/models/pull/providerDto';
import type { VisitAttributeDTO } from '@/core/sync/models/pull/visitAttributeDto';
import type { VisitDTO } from '@/core/sync/models/pull/visitDto';

import {
  toEncounterRow,
  toLocationRow,
  toObsRow,
  toPatientAttributeRow,
  toPatientRow,
  toProviderAttributeRow,
  toProviderRow,
  toVisitAttributeRow,
  toVisitRow,
} from '../dtoToRow';

/**
 * One full DTO per mapper, with every field filled in, checked whole. The
 * column names are the point: a wrong one compiles only if it is also a real
 * column, and then it writes the right value into the wrong place.
 */

/** A copy of `obj` with `key` left off, the way `renameKeys` leaves off a key the server did not send. */
const without = <T extends object, K extends keyof T>(obj: T, key: K): Omit<T, K> =>
  Object.fromEntries(Object.entries(obj).filter(([k]) => k !== key)) as Omit<T, K>;

const PATIENT_UUID = '2b3c4d5e-0000-4000-8000-000000000001';
const VISIT_UUID = '3c4d5e6f-0000-4000-8000-000000000001';
const ENCOUNTER_UUID = '4d5e6f70-0000-4000-8000-000000000001';
const OBS_UUID = '5e6f7081-0000-4000-8000-000000000001';
const PROVIDER_UUID = '6f708192-0000-4000-8000-000000000001';
const LOCATION_UUID = '708192a3-0000-4000-8000-000000000001';
const USER_UUID = '8192a3b4-0000-4000-8000-000000000001';
const TYPE_UUID = '92a3b4c5-0000-4000-8000-000000000001';
const ATTRIBUTE_UUID = 'a3b4c5d6-0000-4000-8000-000000000001';

const patientDto: PatientDTO = {
  uuid: PATIENT_UUID,
  openmrsId: 'OM-1',
  firstName: 'Asha',
  middleName: 'K',
  lastName: 'Devi',
  dateOfBirth: 'Apr 2, 1998 12:00:00 AM',
  phoneNumber: '9999999999',
  address1: 'House 1',
  address2: 'Lane 2',
  cityVillage: 'Village',
  stateProvince: 'State',
  postalCode: '110001',
  country: 'India',
  educationStatus: 'Primary',
  economicStatus: 'APL',
  gender: 'F',
  dateCreated: '2026-12-01 10:00:00',
  creatorUuid: USER_UUID,
  dead: 0,
  voided: 0,
};

const patientAttributeDto: PatientAttributesDTO = {
  uuid: ATTRIBUTE_UUID,
  patientUuid: PATIENT_UUID,
  personAttributeTypeUuid: TYPE_UUID,
  value: '25',
};

const locationDto: LocationDTO = { locationUuid: LOCATION_UUID, name: 'PHC', retired: 0 };

const providerDto: ProviderDTO = {
  uuid: PROVIDER_UUID,
  identifier: 'nurse1',
  givenName: 'Rita',
  middleName: 'S',
  familyName: 'Rao',
  gender: 'F',
  dateOfBirth: '1990-01-01',
  emailId: 'rita@example.org',
  telephoneNumber: '8888888888',
  countryCode: '91',
  role: 'Nurse',
  userUuid: USER_UUID,
  providerId: '12',
  voided: 0,
};

const providerAttributeDto: ProviderAttributeListDTO = {
  uuid: ATTRIBUTE_UUID,
  providerUuid: PROVIDER_UUID,
  attributeTypeUuid: TYPE_UUID,
  value: 'Labour ward',
  voided: 0,
};

const visitDto: VisitDTO = {
  uuid: VISIT_UUID,
  patientUuid: PATIENT_UUID,
  visitTypeUuid: TYPE_UUID,
  startDate: '2026-12-01 10:00:00',
  endDate: '2026-12-02 10:00:00',
  locationUuid: LOCATION_UUID,
  creatorUuid: USER_UUID,
  voided: 1,
};

const visitAttributeDto: VisitAttributeDTO = {
  uuid: ATTRIBUTE_UUID,
  visitUuid: VISIT_UUID,
  visitAttributeTypeUuid: TYPE_UUID,
  value: 'nurse-1',
  voided: 0,
};

const encounterDto: EncounterDTO = {
  uuid: ENCOUNTER_UUID,
  visitUuid: VISIT_UUID,
  encounterTypeUuid: TYPE_UUID,
  encounterTime: '2026-12-01T10:00:00Z',
  providerUuid: PROVIDER_UUID,
  privacyNoticeValue: 'Accept',
  voided: 0,
};

const obsDto: ObsDTO = {
  uuid: OBS_UUID,
  encounterUuid: ENCOUNTER_UUID,
  conceptUuid: TYPE_UUID,
  value: '120',
  comment: 'R',
  creator: 2404,
  creatorUuid: USER_UUID,
  obsServerModifiedDate: '2026-12-01 11:00:00',
  obsDatetime: '2026-12-01 10:30:00',
  voided: 0,
};

describe('DTO to row mappers', () => {
  describe('every field lands in its column', () => {
    it('toPatientRow', () => {
      expect(toPatientRow(patientDto)).toEqual({
        uuid: PATIENT_UUID,
        openmrs_id: 'OM-1',
        first_name: 'Asha',
        middle_name: 'K',
        last_name: 'Devi',
        date_of_birth: '1998-04-02',
        phone_number: '9999999999',
        address1: 'House 1',
        address2: 'Lane 2',
        city_village: 'Village',
        state_province: 'State',
        postal_code: '110001',
        country: 'India',
        education_status: null,
        economic_status: null,
        gender: 'F',
        dateCreated: '2026-12-01 10:00:00',
        creatoruuid: USER_UUID,
        dead: '0',
        voided: 0,
      });
    });

    it('toPatientAttributeRow', () => {
      expect(toPatientAttributeRow(patientAttributeDto)).toEqual({
        uuid: ATTRIBUTE_UUID,
        patientuuid: PATIENT_UUID,
        person_attribute_type_uuid: TYPE_UUID,
        value: '25',
      });
    });

    it('toLocationRow', () => {
      expect(toLocationRow(locationDto)).toEqual({
        locationuuid: LOCATION_UUID,
        name: 'PHC',
        retired: 0,
      });
    });

    it('toProviderRow', () => {
      expect(toProviderRow(providerDto)).toEqual({
        uuid: PROVIDER_UUID,
        identifier: 'nurse1',
        given_name: 'Rita',
        middle_name: 'S',
        family_name: 'Rao',
        gender: 'F',
        dateofbirth: '1990-01-01',
        emailId: 'rita@example.org',
        telephoneNumber: '8888888888',
        countryCode: '91',
        role: 'Nurse',
        useruuid: USER_UUID,
        providerId: '12',
        voided: 0,
      });
    });

    it('toProviderAttributeRow', () => {
      expect(toProviderAttributeRow(providerAttributeDto)).toEqual({
        uuid: ATTRIBUTE_UUID,
        provideruuid: PROVIDER_UUID,
        attributetypeuuid: TYPE_UUID,
        value: 'Labour ward',
        voided: 0,
      });
    });

    it('toVisitRow', () => {
      expect(toVisitRow(visitDto)).toEqual({
        uuid: VISIT_UUID,
        patientuuid: PATIENT_UUID,
        visit_type_uuid: TYPE_UUID,
        startdate: '2026-12-01 10:00:00',
        enddate: '2026-12-02 10:00:00',
        locationuuid: LOCATION_UUID,
        creator: USER_UUID,
        voided: 1,
      });
    });

    it('toVisitAttributeRow', () => {
      expect(toVisitAttributeRow(visitAttributeDto)).toEqual({
        uuid: ATTRIBUTE_UUID,
        visit_uuid: VISIT_UUID,
        visit_attribute_type_uuid: TYPE_UUID,
        value: 'nurse-1',
        voided: 0,
      });
    });

    it('toEncounterRow', () => {
      expect(toEncounterRow(encounterDto)).toEqual({
        uuid: ENCOUNTER_UUID,
        visituuid: VISIT_UUID,
        encounter_type_uuid: TYPE_UUID,
        encounter_time: '2026-12-01T10:00:00Z',
        provider_uuid: PROVIDER_UUID,
        privacynotice_value: 'Accept',
        voided: 0,
      });
    });

    it('toObsRow', () => {
      expect(toObsRow(obsDto)).toEqual({
        uuid: OBS_UUID,
        encounteruuid: ENCOUNTER_UUID,
        conceptuuid: TYPE_UUID,
        value: '120',
        comment: 'R',
        creator: '2404',
        creatoruuid: USER_UUID,
        obsservermodifieddate: '2026-12-01 11:00:00',
        created_date: '2026-12-01 10:30:00',
        voided: 0,
      });
    });
  });

  describe('date of birth, wire to column', () => {
    it.each([
      ['Jul 13, 2001 12:00:00 AM', '2001-07-13'],
      ['Dec 2, 2004 12:00:00 AM', '2004-12-02'],
      ['Nov 30, 1998 12:00:00 AM', '1998-11-30'],
      ['Sep 9, 1999 12:00:00 AM', '1999-09-09'],
      ['July 13, 2001 12:00:00 AM', '2001-07-13'],
    ])('%s becomes %s', (input, expected) => {
      expect(toPatientRow({ ...patientDto, dateOfBirth: input })?.date_of_birth).toBe(expected);
    });

    it.each([
      ['2001-07-13', ''],
      ['not a date', ''],
      ['', ''],
      [null, ''],
    ])('%s becomes an empty string', (input, expected) => {
      expect(toPatientRow({ ...patientDto, dateOfBirth: input })?.date_of_birth).toBe(expected);
    });

    it('a key the server did not send becomes an empty string', () => {
      expect(toPatientRow(without(patientDto, 'dateOfBirth'))?.date_of_birth).toBe('');
    });
  });

  describe('numbers that become text', () => {
    it('obs creator 2404 becomes "2404"', () => {
      expect(toObsRow({ ...obsDto, creator: 2404 })?.creator).toBe('2404');
    });

    it('obs creator null stays null, not "null"', () => {
      expect(toObsRow({ ...obsDto, creator: null })?.creator).toBeNull();
    });

    it('patient dead 1 becomes "1"', () => {
      expect(toPatientRow({ ...patientDto, dead: 1 })?.dead).toBe('1');
    });
  });

  describe('attribute rows that cannot be read back are null', () => {
    it.each(['patientUuid', 'personAttributeTypeUuid', 'value'] as const)(
      'patient attribute without %s',
      (field) => {
        expect(toPatientAttributeRow(without(patientAttributeDto, field))).toBeNull();
        expect(toPatientAttributeRow({ ...patientAttributeDto, [field]: null })).toBeNull();
      },
    );

    it.each(['providerUuid', 'attributeTypeUuid'] as const)(
      'provider attribute without %s',
      (field) => {
        expect(toProviderAttributeRow(without(providerAttributeDto, field))).toBeNull();
        expect(toProviderAttributeRow({ ...providerAttributeDto, [field]: null })).toBeNull();
      },
    );

    it.each(['visitUuid', 'visitAttributeTypeUuid'] as const)(
      'visit attribute without %s',
      (field) => {
        expect(toVisitAttributeRow(without(visitAttributeDto, field))).toBeNull();
        expect(toVisitAttributeRow({ ...visitAttributeDto, [field]: null })).toBeNull();
      },
    );

    it.each(['', '   '])('patient attribute with the blank value %j', (value) => {
      expect(toPatientAttributeRow({ ...patientAttributeDto, value })).toBeNull();
    });

    it('each attribute mapper returns null when the uuid is missing', () => {
      expect(
        toPatientAttributeRow(without(patientAttributeDto, 'uuid') as PatientAttributesDTO),
      ).toBeNull();
      expect(
        toProviderAttributeRow(without(providerAttributeDto, 'uuid') as ProviderAttributeListDTO),
      ).toBeNull();
      expect(
        toVisitAttributeRow(without(visitAttributeDto, 'uuid') as VisitAttributeDTO),
      ).toBeNull();
    });
  });

  describe('a key the server left out', () => {
    it('toPatientRow clears every column it carries', () => {
      expect(toPatientRow({ uuid: PATIENT_UUID, voided: 0 })).toStrictEqual({
        uuid: PATIENT_UUID,
        openmrs_id: null,
        first_name: null,
        middle_name: null,
        last_name: null,
        date_of_birth: '',
        phone_number: null,
        address1: null,
        address2: null,
        city_village: null,
        state_province: null,
        postal_code: null,
        country: null,
        education_status: null,
        economic_status: null,
        gender: null,
        dateCreated: null,
        creatoruuid: null,
        dead: null,
        voided: 0,
      });
    });

    it('toLocationRow clears every column it carries', () => {
      expect(toLocationRow({ locationUuid: LOCATION_UUID })).toStrictEqual({
        locationuuid: LOCATION_UUID,
        name: null,
        retired: null,
      });
    });

    it('toProviderRow clears every column it carries', () => {
      expect(toProviderRow({ uuid: PROVIDER_UUID, voided: 0 })).toStrictEqual({
        uuid: PROVIDER_UUID,
        identifier: null,
        given_name: null,
        middle_name: null,
        family_name: null,
        gender: null,
        dateofbirth: null,
        emailId: null,
        telephoneNumber: null,
        countryCode: null,
        role: null,
        useruuid: null,
        providerId: null,
        voided: 0,
      });
    });

    it('toVisitRow clears every column it carries', () => {
      expect(toVisitRow({ uuid: VISIT_UUID, voided: 0 })).toStrictEqual({
        uuid: VISIT_UUID,
        patientuuid: null,
        visit_type_uuid: null,
        startdate: null,
        enddate: null,
        locationuuid: null,
        creator: null,
        voided: 0,
      });
    });

    it('toEncounterRow clears every column it carries', () => {
      expect(toEncounterRow({ uuid: ENCOUNTER_UUID, voided: 0 })).toStrictEqual({
        uuid: ENCOUNTER_UUID,
        visituuid: null,
        encounter_type_uuid: null,
        encounter_time: null,
        provider_uuid: null,
        privacynotice_value: null,
        voided: 0,
      });
    });

    it('toObsRow clears every column it carries', () => {
      expect(toObsRow({ uuid: OBS_UUID, voided: 0 })).toStrictEqual({
        uuid: OBS_UUID,
        encounteruuid: null,
        conceptuuid: null,
        value: null,
        comment: null,
        creator: null,
        creatoruuid: null,
        obsservermodifieddate: null,
        created_date: null,
        voided: 0,
      });
    });

    it('voided left out stays undefined, never null', () => {
      expect(toPatientRow(without(patientDto, 'voided') as PatientDTO)?.voided).toBeUndefined();
      expect(toProviderRow(without(providerDto, 'voided') as ProviderDTO)?.voided).toBeUndefined();
      expect(
        toProviderAttributeRow(
          without(providerAttributeDto, 'voided') as ProviderAttributeListDTO,
        )?.voided,
      ).toBeUndefined();
      expect(toVisitRow(without(visitDto, 'voided') as VisitDTO)?.voided).toBeUndefined();
      expect(
        toVisitAttributeRow(without(visitAttributeDto, 'voided') as VisitAttributeDTO)?.voided,
      ).toBeUndefined();
      expect(toEncounterRow(without(encounterDto, 'voided') as EncounterDTO)?.voided).toBeUndefined();
      expect(toObsRow(without(obsDto, 'voided') as ObsDTO)?.voided).toBeUndefined();
    });

    it('voided sent as null stays undefined, the same as left out', () => {
      const nullVoided = { voided: null } as unknown as { voided: number };
      expect(toPatientRow({ ...patientDto, ...nullVoided })?.voided).toBeUndefined();
      expect(toProviderRow({ ...providerDto, ...nullVoided })?.voided).toBeUndefined();
      expect(
        toProviderAttributeRow({ ...providerAttributeDto, ...nullVoided })?.voided,
      ).toBeUndefined();
      expect(toVisitRow({ ...visitDto, ...nullVoided })?.voided).toBeUndefined();
      expect(toVisitAttributeRow({ ...visitAttributeDto, ...nullVoided })?.voided).toBeUndefined();
      expect(toEncounterRow({ ...encounterDto, ...nullVoided })?.voided).toBeUndefined();
      expect(toObsRow({ ...obsDto, ...nullVoided })?.voided).toBeUndefined();
    });
  });

  it('a field the server did not send becomes null, so the column is cleared', () => {
    expect(toPatientRow(without(patientDto, 'firstName'))?.first_name).toBeNull();
  });

  it('every whole-row mapper returns null when its key is missing', () => {
    expect(toPatientRow(without(patientDto, 'uuid') as PatientDTO)).toBeNull();
    expect(toLocationRow(without(locationDto, 'locationUuid') as LocationDTO)).toBeNull();
    expect(toProviderRow(without(providerDto, 'uuid') as ProviderDTO)).toBeNull();
    expect(toVisitRow(without(visitDto, 'uuid') as VisitDTO)).toBeNull();
    expect(toEncounterRow(without(encounterDto, 'uuid') as EncounterDTO)).toBeNull();
    expect(toObsRow(without(obsDto, 'uuid') as ObsDTO)).toBeNull();
  });

  it('no row carries sync or modified_date', () => {
    const rows = [
      toPatientRow(patientDto),
      toPatientAttributeRow(patientAttributeDto),
      toLocationRow(locationDto),
      toProviderRow(providerDto),
      toProviderAttributeRow(providerAttributeDto),
      toVisitRow(visitDto),
      toVisitAttributeRow(visitAttributeDto),
      toEncounterRow(encounterDto),
      toObsRow(obsDto),
    ];

    for (const row of rows) {
      expect(row).not.toHaveProperty('sync');
      expect(row).not.toHaveProperty('modified_date');
    }
  });
});
