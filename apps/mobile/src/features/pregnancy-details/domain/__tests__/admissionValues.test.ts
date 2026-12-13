import {
  OBS_ACTIVE_LABOR_DIAGNOSED,
  OBS_ADMISSION_DATE,
  OBS_ADMISSION_TIME,
  OBS_BED_NUMBER,
  OBS_EDD,
  OBS_GRAVIDA,
  OBS_HOSPITAL_ID,
  OBS_HOSPITAL_MATERNITY,
  OBS_LABOR_ONSET,
  OBS_LMP,
  OBS_MEMBRANE_RUPTURED_TIMESTAMP,
  OBS_PARITY,
  OBS_PRIMARY_DOCTOR,
  OBS_RISK_FACTORS,
  OBS_SECONDARY_DOCTOR,
} from '@/core/db/constants/obs';

import {
  MEMBRANE_OPTION_INTACT,
  MEMBRANE_OPTION_KNOWN,
  MEMBRANE_OPTION_UNKNOWN,
  NOT_APPLICABLE,
  NOT_APPLICABLE_FULL_TEXT,
  ONSET_SPONTANEOUS,
  type PackedAdmissionValues,
  computeGravida,
  formatBedNumber,
  formatDoctor,
  formatMembraneRuptured,
  formatParity,
  formatTimestamp,
  packAdmissionValues,
  parseCount,
} from '../admissionValues';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
} from '../pregnancyDetailsForm.schema';

describe('formatParity', () => {
  it('joins births and abortions with a comma and no space', () => {
    expect(formatParity('2', '1')).toBe('2,1');
  });

  it('keeps empty counts as they are, as the legacy does', () => {
    expect(formatParity('', '')).toBe(',');
  });
});

describe('formatTimestamp', () => {
  it('puts one space between date and time and keeps the time trailing space', () => {
    expect(formatTimestamp('01/09/2026', '14:15 ')).toBe('01/09/2026 14:15 ');
  });

  it('gives a single space for two empty parts (the pack drops it as blank)', () => {
    expect(formatTimestamp('', '')).toBe(' ');
  });
});

describe('formatMembraneRuptured', () => {
  it('stores U for Unknown and I for Intact, whatever the date and time', () => {
    expect(formatMembraneRuptured(MEMBRANE_OPTION_UNKNOWN, '01/09/2026', '09:30 ')).toBe('U');
    expect(formatMembraneRuptured(MEMBRANE_OPTION_INTACT, '01/09/2026', '09:30 ')).toBe('I');
  });

  it('stores the date and time for Known', () => {
    expect(formatMembraneRuptured(MEMBRANE_OPTION_KNOWN, '01/09/2026', '09:30 ')).toBe(
      '01/09/2026 09:30 ',
    );
  });

  it('is case-sensitive: any other text takes the timestamp branch', () => {
    expect(formatMembraneRuptured('unknown', '', '')).toBe(' ');
  });

  it('gives a blank value when no choice is made (the pack drops it)', () => {
    expect(formatMembraneRuptured('', '', '')).toBe(' ');
  });
});

describe('formatDoctor', () => {
  it('joins the user uuid and the name with @#@', () => {
    expect(formatDoctor('doc-1', 'Asha Rao')).toBe('doc-1@#@Asha Rao');
  });

  it('stores the Not Applicable row as NA@#@Not Applicable', () => {
    expect(formatDoctor(NOT_APPLICABLE, NOT_APPLICABLE_FULL_TEXT)).toBe('NA@#@Not Applicable');
  });
});

describe('formatBedNumber', () => {
  it('stores NA for an empty bed number', () => {
    expect(formatBedNumber('')).toBe('NA');
  });

  it('keeps a typed bed number as it is', () => {
    expect(formatBedNumber('T5')).toBe('T5');
  });

  it('turns only exactly empty text into NA, as the legacy ifEmpty', () => {
    expect(formatBedNumber('  ')).toBe('  ');
  });
});

describe('parseCount', () => {
  it.each([
    ['07', 7],
    ['-3', -3],
    ['', 0],
    ['x', 0],
    ['1.5', 0],
  ])('reads %p as %p', (value, expected) => {
    expect(parseCount(value)).toBe(expected);
  });
});

describe('computeGravida', () => {
  it('gives 1 when both boxes are empty', () => {
    expect(computeGravida('', '')).toBe('1');
  });

  it('adds births, abortions and this pregnancy', () => {
    expect(computeGravida('2', '1')).toBe('4');
  });

  it('counts an empty box as 0', () => {
    expect(computeGravida('2', '')).toBe('3');
  });

  it('can go above 20 (the gravida rule, Step 51, catches it)', () => {
    expect(computeGravida('15', '8')).toBe('24');
  });
});

function filledForm(): PregnancyDetailsFormValues {
  return {
    admission: {
      ...EMPTY_PREGNANCY_DETAILS_FORM.admission,
      admissionDate: '01/09/2026',
      admissionTime: '14:15 ',
      hospitalId: 'H123',
      bedNumber: 'T5',
      primaryDoctorUuid: 'doc-1',
      primaryDoctorName: 'Asha Rao',
      secondaryDoctorUuid: 'doc-2',
      secondaryDoctorName: 'Meena Iyer',
    },
    obstetric: {
      ...EMPTY_PREGNANCY_DETAILS_FORM.obstetric,
      lmp: '01/01/2026',
      edd: '08/10/2026',
      births: '2',
      abortions: '1',
      riskFactors: ['Syphilis', 'Pre-eclampsia'],
      otherRiskFactors: ['Fever'],
    },
    labour: {
      ...EMPTY_PREGNANCY_DETAILS_FORM.labour,
      labourOnset: ONSET_SPONTANEOUS,
      activeLabourDate: '01/09/2026',
      activeLabourTime: '10:00 ',
      membraneChoice: MEMBRANE_OPTION_KNOWN,
      membraneDate: '01/09/2026',
      membraneTime: '09:30 ',
    },
  };
}

function packWith(patch: {
  admission?: Partial<PregnancyDetailsFormValues['admission']>;
  obstetric?: Partial<PregnancyDetailsFormValues['obstetric']>;
  labour?: Partial<PregnancyDetailsFormValues['labour']>;
}): PackedAdmissionValues {
  const form = filledForm();
  return packAdmissionValues({
    admission: { ...form.admission, ...patch.admission },
    obstetric: { ...form.obstetric, ...patch.obstetric },
    labour: { ...form.labour, ...patch.labour },
  });
}

describe('packAdmissionValues', () => {
  it('packs all 14 values in the legacy order', () => {
    expect(Object.entries(packAdmissionValues(filledForm()))).toEqual([
      [OBS_ADMISSION_DATE, '01/09/2026'],
      [OBS_ADMISSION_TIME, '14:15 '],
      [OBS_PARITY, '2,1'],
      [OBS_LABOR_ONSET, 'Spontaneous'],
      [OBS_ACTIVE_LABOR_DIAGNOSED, '01/09/2026 10:00 '],
      [OBS_MEMBRANE_RUPTURED_TIMESTAMP, '01/09/2026 09:30 '],
      [OBS_RISK_FACTORS, 'Syphilis, Pre-eclampsia, Fever'],
      [OBS_PRIMARY_DOCTOR, 'doc-1@#@Asha Rao'],
      [OBS_SECONDARY_DOCTOR, 'doc-2@#@Meena Iyer'],
      [OBS_BED_NUMBER, 'T5'],
      [OBS_GRAVIDA, '4'],
      [OBS_LMP, '01/01/2026'],
      [OBS_EDD, '08/10/2026'],
      [OBS_HOSPITAL_ID, 'H123'],
    ]);
  });

  it('never writes Hospital / Maternity', () => {
    expect(Object.keys(packAdmissionValues(filledForm()))).not.toContain(OBS_HOSPITAL_MATERNITY);
  });

  it('leaves the secondary doctor out when no name is set', () => {
    const values = packWith({ admission: { secondaryDoctorName: '' } });
    expect(Object.keys(values)).not.toContain(OBS_SECONDARY_DOCTOR);
    expect(Object.keys(values)).toHaveLength(13);
  });

  it('writes Not Applicable as NA@#@Not Applicable', () => {
    const values = packWith({
      admission: {
        secondaryDoctorUuid: NOT_APPLICABLE,
        secondaryDoctorName: NOT_APPLICABLE_FULL_TEXT,
      },
    });
    expect(values[OBS_SECONDARY_DOCTOR]).toBe('NA@#@Not Applicable');
  });

  it('stores None when no risk factor is picked or typed', () => {
    const values = packWith({ obstetric: { riskFactors: [], otherRiskFactors: [] } });
    expect(values[OBS_RISK_FACTORS]).toBe('None');
  });

  it('stores NA for an empty bed number', () => {
    expect(packWith({ admission: { bedNumber: '' } })[OBS_BED_NUMBER]).toBe('NA');
  });

  it('drops an empty or blank value', () => {
    expect(Object.keys(packWith({ admission: { hospitalId: '' } }))).not.toContain(OBS_HOSPITAL_ID);
    expect(Object.keys(packWith({ admission: { hospitalId: '  ' } }))).not.toContain(
      OBS_HOSPITAL_ID,
    );
  });

  it('keeps a written value untrimmed', () => {
    const values = packWith({ obstetric: { otherRiskFactors: ['Fever '] } });
    expect(values[OBS_RISK_FACTORS]).toBe('Syphilis, Pre-eclampsia, Fever ');
  });

  it.each([
    [MEMBRANE_OPTION_UNKNOWN, 'U'],
    [MEMBRANE_OPTION_INTACT, 'I'],
  ])('stores ruptured membrane %s as %s', (choice, stored) => {
    const values = packWith({
      labour: { membraneChoice: choice, membraneDate: '', membraneTime: '' },
    });
    expect(values[OBS_MEMBRANE_RUPTURED_TIMESTAMP]).toBe(stored);
  });

  it('drops the ruptured membrane value when no choice is made', () => {
    const values = packWith({
      labour: { membraneChoice: '', membraneDate: '', membraneTime: '' },
    });
    expect(Object.keys(values)).not.toContain(OBS_MEMBRANE_RUPTURED_TIMESTAMP);
  });

  it('works gravida out from the counts', () => {
    expect(packWith({ obstetric: { births: '', abortions: '' } })[OBS_GRAVIDA]).toBe('1');
  });
});
