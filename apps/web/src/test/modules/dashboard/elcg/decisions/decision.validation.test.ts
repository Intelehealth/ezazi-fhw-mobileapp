import { describe, expect, it } from 'vitest';
import {
  emptyIvFluidRow,
  emptyMedicationRow,
  emptyNoteRow,
  emptyOxytocinRow,
  type MedicationRow,
} from '../../../../../modules/dashboard/elcg/decisions/decision.rows';
import {
  ivFluidFormSchema,
  medicationFormSchema,
  noteFormSchema,
  oxytocinFormSchema,
} from '../../../../../modules/dashboard/elcg/decisions/decision.validation';

/** Each failing field and its message, for one row. */
function issues(
  schema: {
    safeParse: (value: unknown) => {
      success: boolean;
      error?: { issues: { path: (string | number)[]; message: string }[] };
    };
  },
  row: object
): Record<string, string> {
  const result = schema.safeParse({ rows: [row] });
  return Object.fromEntries(
    (result.error?.issues ?? []).map(issue => [
      String(issue.path[issue.path.length - 1]),
      issue.message,
    ])
  );
}

describe('noteFormSchema', () => {
  const schema = noteFormSchema('Enter plan');

  it('requires text other than spaces', () => {
    expect(issues(schema, { ...emptyNoteRow(), value: '   ' })).toEqual({
      value: 'Enter plan',
    });
    expect(issues(schema, { ...emptyNoteRow(), value: 'Rest' })).toEqual({});
  });

  it('does not check a row that was removed', () => {
    expect(
      issues(schema, { ...emptyNoteRow(), obsUuid: 'obs-1', isDeleted: true })
    ).toEqual({});
  });
});

describe('oxytocinFormSchema', () => {
  /* The default profile's ranges — the Android values in @ezazi/clinical-rules. */
  const oxytocinSchema = oxytocinFormSchema('default');
  const valid = {
    ...emptyOxytocinRow(),
    strength: '5',
    infusionRate: '20',
    infusionStatus: 'Start',
  };

  it('accepts a full order in range', () => {
    expect(issues(oxytocinSchema, valid)).toEqual({});
  });

  it('requires every field', () => {
    expect(issues(oxytocinSchema, emptyOxytocinRow())).toEqual({
      strength: 'Enter strength',
      infusionRate: 'Enter infusion rate',
      infusionStatus: 'Select infusion status',
    });
  });

  it.each([
    ['0', '20'],
    ['11', '20'],
    ['abc', '20'],
  ])('holds the strength to 1–10 (%s)', (strength, infusionRate) => {
    expect(
      issues(oxytocinSchema, { ...valid, strength, infusionRate })
    ).toEqual({ strength: 'Strength should be between 1 to 10' });
  });

  it.each(['4', '61'])('holds the rate to 5–60 (%s)', infusionRate => {
    expect(issues(oxytocinSchema, { ...valid, infusionRate })).toEqual({
      infusionRate: 'Infusion rate should be between 5 to 60',
    });
  });
});

describe('ivFluidFormSchema', () => {
  const ivFluidSchema = ivFluidFormSchema('default');
  const valid = {
    ...emptyIvFluidRow(),
    type: 'Normal Saline',
    infusionRate: '30',
    infusionStatus: 'Continue',
  };

  it('accepts a full order, with no other type unless the type is "Other"', () => {
    expect(issues(ivFluidSchema, valid)).toEqual({});
  });

  it('requires every field', () => {
    expect(issues(ivFluidSchema, emptyIvFluidRow())).toEqual({
      type: 'Enter type',
      infusionRate: 'Enter infusion rate',
      infusionStatus: 'Select infusion status',
    });
  });

  it('asks for the other type, up to 15 characters', () => {
    const other = { ...valid, type: 'Other' };
    expect(issues(ivFluidSchema, other)).toEqual({
      otherType: 'Enter other type',
    });
    expect(
      issues(ivFluidSchema, { ...other, otherType: 'A'.repeat(16) })
    ).toEqual({ otherType: 'Other type should be less than 15 characters' });
    expect(issues(ivFluidSchema, { ...other, otherType: 'Mannitol' })).toEqual(
      {}
    );
  });

  it('holds the rate to 5–60', () => {
    expect(issues(ivFluidSchema, { ...valid, infusionRate: '70' })).toEqual({
      infusionRate: 'Infusion rate should be between 5 to 60',
    });
  });
});

describe('medicationFormSchema', () => {
  const valid: MedicationRow = {
    ...emptyMedicationRow(),
    typeOfMedicine: 'Tablet',
    medicineName: 'Paracetamol',
    strength: '650 mg',
    dosage: '1',
    dosageUnit: 'Tab',
    frequency: 'Thrice daily (TID)',
    routeOfMedicine: 'Oral',
    duration: '3',
    durationUnit: 'Days',
  };

  it('accepts a full prescription, the remark being optional', () => {
    expect(issues(medicationFormSchema, valid)).toEqual({});
  });

  it('caps each field at its length', () => {
    expect(
      issues(medicationFormSchema, {
        ...valid,
        medicineName: 'M'.repeat(101),
        typeOfMedicine: 'F'.repeat(16),
        strength: 'S'.repeat(16),
        dosage: '1'.repeat(11),
        dosageUnit: 'U'.repeat(11),
        frequency: 'Q'.repeat(26),
        routeOfMedicine: 'R'.repeat(26),
        duration: '2'.repeat(16),
        durationUnit: 'D'.repeat(16),
        remark: 'K'.repeat(16),
      })
    ).toEqual({
      medicineName: 'Medicine name should be less than 100 characters',
      typeOfMedicine: 'Type should be less than 15 characters',
      strength: 'Strength should be less than 15 characters',
      dosage: 'Dosage should be less than 10 characters',
      dosageUnit: 'Dosage unit should be less than 10 characters',
      frequency: 'Frequency should be less than 25 characters',
      routeOfMedicine: 'Route should be less than 25 characters',
      duration: 'Duration should be less than 15 characters',
      durationUnit: 'Duration unit should be less than 15 characters',
      remark: 'Remark should be less than 15 characters',
    });
  });

  it('rejects a negative or non-numeric dosage and duration', () => {
    expect(
      issues(medicationFormSchema, { ...valid, dosage: '-1', duration: 'x' })
    ).toEqual({
      dosage: 'Dosage cannot be negative',
      duration: 'Duration cannot be negative',
    });
  });

  /* The stored `Form | Name | Strength | dosage::unit | …` is split on these. */
  it('rejects | and :: in the free-text fields, which would shift the stored prescription', () => {
    expect(
      issues(medicationFormSchema, {
        ...valid,
        medicineName: 'Paracetamol | IV',
        strength: '5::10 mg',
        remark: 'after|food',
      })
    ).toEqual({
      medicineName: 'Medicine name cannot contain | or ::',
      strength: 'Strength cannot contain | or ::',
      remark: 'Remark cannot contain | or ::',
    });
  });

  it('still accepts a single colon, as in a 1:1000 strength', () => {
    expect(
      issues(medicationFormSchema, {
        ...valid,
        medicineName: 'Adrenaline',
        strength: '1:1000',
        remark: 'at 10:30',
      })
    ).toEqual({});
  });

  it('does not check a removed row for separators', () => {
    expect(
      issues(medicationFormSchema, {
        ...valid,
        medicineName: 'Paracetamol | IV',
        isDeleted: true,
      })
    ).toEqual({});
  });
});
