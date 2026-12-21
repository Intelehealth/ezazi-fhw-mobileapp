import type { PatientListItem } from '../searchPatient.types';
import { filterPatients, matchesQuery } from '../patientListFilter';

/**
 * Pure rules over plain card literals. No database, no i18n: the filter reads
 * the raw search fields and nothing else.
 */

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PRIYA_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

const MEERA_UUID = '91b2d4c7-5e8a-4f31-b06d-7c2a9e5f1834';

const PRIYA: PatientListItem = {
  uuid: PRIYA_UUID,
  name: 'Priya Kamal Jadhav',
  meta: 'ID-EZ-10488 · 28 yrs',
  search: {
    firstName: 'Priya',
    middleName: 'Kamal',
    lastName: 'Jadhav',
    openmrsId: 'EZ-10488',
  },
};

const MEERA: PatientListItem = {
  uuid: MEERA_UUID,
  name: 'Meera Patil',
  meta: 'N/A',
  search: {
    firstName: 'Meera',
    middleName: '',
    lastName: 'Patil',
    openmrsId: '',
  },
};

describe('matchesQuery', () => {
  it('matches part of the first name', () => {
    expect(matchesQuery(PRIYA, 'pri')).toBe(true);
  });

  it('matches the middle name on its own', () => {
    expect(matchesQuery(PRIYA, 'kamal')).toBe(true);
  });

  it('matches the last name on its own', () => {
    expect(matchesQuery(PRIYA, 'jadhav')).toBe(true);
  });

  // Case and extra spaces do not matter, so what a health worker types in a
  // hurry still finds the patient.
  it('matches first and last name, whatever the case and spacing', () => {
    expect(matchesQuery(PRIYA, '  PRIYA   JADHAV ')).toBe(true);
  });

  it('matches first, middle and last name together', () => {
    expect(matchesQuery(PRIYA, 'priya kamal jadhav')).toBe(true);
  });

  // The rule is "the field contains what was typed", so a middle INITIAL is
  // not a match. Nothing shortens "Kamal" to "K" on the way in.
  it('does not match a middle initial standing in for the middle name', () => {
    expect(matchesQuery(PRIYA, 'priya k jadhav')).toBe(false);
  });

  it('matches part of the OpenMRS id', () => {
    expect(matchesQuery(PRIYA, '10488')).toBe(true);
  });

  // "ID-" is display text on the meta line, not part of the id itself.
  it('does not match the display prefix of the id', () => {
    expect(matchesQuery(PRIYA, 'ID-')).toBe(false);
  });

  it('does not match a name that is not there', () => {
    expect(matchesQuery(PRIYA, 'meera')).toBe(false);
  });

  // Nothing fills the phone yet; the rule is ready for the day it does.
  it('matches part of the phone number', () => {
    const withPhone = { ...PRIYA, search: { ...PRIYA.search, phone: '9876543210' } };

    expect(matchesQuery(withPhone, '98765')).toBe(true);
  });

  it('matches nothing against an empty id', () => {
    const noId = { ...PRIYA, search: { ...PRIYA.search, openmrsId: '' } };

    expect(matchesQuery(noId, 'EZ')).toBe(false);
  });
});

describe('filterPatients', () => {
  const ROWS = [PRIYA, MEERA];

  // The same array back, not a copy: an untouched list is not rebuilt.
  it('hands back the list as it is when the search box is empty', () => {
    expect(filterPatients(ROWS, '')).toBe(ROWS);
  });

  it('hands back the list as it is when the search box holds only spaces', () => {
    expect(filterPatients(ROWS, '   ')).toBe(ROWS);
  });

  it('keeps only the rows that match', () => {
    expect(filterPatients(ROWS, 'pri')).toEqual([PRIYA]);
  });

  it('keeps nothing when no row matches', () => {
    expect(filterPatients(ROWS, 'zzz')).toEqual([]);
  });
});
