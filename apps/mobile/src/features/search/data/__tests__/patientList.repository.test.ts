import '@/core/i18n';
import dayjs from 'dayjs';

import type { Patient } from '@/core/db/schema';

import { toPatientListItem } from '../patientList.repository';

/**
 * A pure mapper, so no database: each case hands it one row literal and checks
 * the card. Strings are the stored ones; this file loads i18n (jest.setup.js does not).
 */

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

/** Every column, null where the case does not use it. */
const ROW: Patient = {
  uuid: PATIENT_UUID,
  openmrs_id: null,
  first_name: 'Priya',
  middle_name: null,
  last_name: 'Jadhav',
  date_of_birth: null,
  phone_number: null,
  address1: null,
  address2: null,
  city_village: null,
  state_province: null,
  postal_code: null,
  country: null,
  gender: null,
  sdw: null,
  creatoruuid: null,
  occupation: null,
  patient_photo: null,
  economic_status: null,
  education_status: null,
  caste: null,
  dead: null,
  dateCreated: null,
  modified_date: null,
  voided: 0,
  sync: false,
};

describe('toPatientListItem', () => {
  it('carries the uuid through', () => {
    expect(toPatientListItem(ROW).uuid).toBe(PATIENT_UUID);
  });

  describe('the name', () => {
    it('joins first and last when there is no middle name', () => {
      expect(toPatientListItem(ROW).name).toBe('Priya Jadhav');
    });

    it('puts the middle name between them', () => {
      expect(toPatientListItem({ ...ROW, middle_name: 'Kamal' }).name).toBe('Priya Kamal Jadhav');
    });
  });

  describe('the meta line', () => {
    it('shows the OpenMRS id', () => {
      expect(toPatientListItem({ ...ROW, openmrs_id: '123' }).meta).toBe('ID-123');
    });

    it('shows N/A while the id is unset', () => {
      expect(toPatientListItem(ROW).meta).toBe('N/A');
    });

    // Counted from today, so the fixture cannot go stale on a birthday.
    it('adds the age after the id', () => {
      const dateOfBirth = dayjs().subtract(28, 'year').format('YYYY-MM-DD');

      expect(toPatientListItem({ ...ROW, date_of_birth: dateOfBirth }).meta).toBe('N/A · 28 yrs');
    });

    it('leaves the age off when the date cannot be read', () => {
      expect(toPatientListItem({ ...ROW, date_of_birth: 'not a date' }).meta).toBe('N/A');
    });
  });

  describe('the search fields', () => {
    it('carries the raw name parts and the OpenMRS id', () => {
      const item = toPatientListItem({
        ...ROW,
        middle_name: 'Kamal',
        openmrs_id: 'EZ-10488',
      });

      expect(item.search).toEqual({
        firstName: 'Priya',
        middleName: 'Kamal',
        lastName: 'Jadhav',
        openmrsId: 'EZ-10488',
        phone: null,
      });
    });

    it('turns a missing column into an empty string, never null', () => {
      expect(toPatientListItem(ROW).search).toEqual({
        firstName: 'Priya',
        middleName: '',
        lastName: 'Jadhav',
        openmrsId: '',
        phone: null,
      });
    });

    it('carries the phone it is given', () => {
      expect(toPatientListItem(ROW, '9876543210').search.phone).toBe('9876543210');
    });
  });
});
