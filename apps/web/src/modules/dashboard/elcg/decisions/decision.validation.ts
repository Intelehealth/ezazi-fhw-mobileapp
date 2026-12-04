import {
  INFUSION_INPUT_ID,
  getRangeFor,
  type InfusionInputId,
  type RangeProfileId,
  type ValidationRange,
} from '@ezazi/clinical-rules';
import { z } from 'zod';
import { OTHER_IV_FLUID_TYPE } from './decision.catalog';
import type {
  IvFluidRow,
  MedicationRow,
  NoteRow,
  OxytocinRow,
} from './decision.rows';

/**
 * The Shared Decision Making dialogs' validators, with the Angular forms'
 * messages. A row the user removed is not checked — it is only voided.
 *
 * Clinical ranges (oxytocin strength, infusion rate) are never written here:
 * they come from @ezazi/clinical-rules for the client's range profile
 * (ARCHITECTURE_RULES §7a), so the schemas that check them take the profile.
 */

type Issue<TRow> = (field: keyof TRow & string, message: string) => void;

const base = {
  obsUuid: z.string().nullable(),
  isDeleted: z.boolean(),
};

function rowsSchema<TRow extends { isDeleted: boolean }>(
  fields: Record<Exclude<keyof TRow, 'obsUuid' | 'isDeleted'>, z.ZodString>,
  check: (row: TRow, issue: Issue<TRow>) => void
) {
  const row = z.object({ ...base, ...fields }).superRefine((value, ctx) => {
    const typed = value as unknown as TRow;
    if (typed.isDeleted) return;
    check(typed, (field, message) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message })
    );
  });
  return z.object({ rows: z.array(row) });
}

const isBlank = (value: string) => value.trim() === '';

/**
 * An input's range for the client's profile. Throws when the package has
 * none: never guess clinical ranges.
 */
function rangeOf(
  profile: RangeProfileId,
  id: InfusionInputId
): ValidationRange {
  const range = getRangeFor(profile, id);
  if (!range) {
    throw new Error(`No validation range for "${id}" in profile "${profile}"`);
  }
  return range;
}

/**
 * A number within `range` (inclusive), as the number inputs'
 * Validators.min/max read it. Returns the Angular message to show, or null.
 */
function rangeError(
  value: string,
  label: string,
  { min, max }: ValidationRange
): string | null {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max
    ? null
    : `${label} should be between ${min} to ${max}`;
}

/** Validators.min(0) on a number input: a non-number or a negative amount fails. */
function negative(value: string): boolean {
  const number = Number(value);
  return !Number.isFinite(number) || number < 0;
}

/** add-assessment / prescribe-plan: each row's text is required. */
export function noteFormSchema(requiredMessage: string) {
  return rowsSchema<NoteRow>({ value: z.string() }, (row, issue) => {
    if (isBlank(row.value)) issue('value', requiredMessage);
  });
}

/** prescribe-oxytocin: strength and infusion rate within the profile's ranges, and a status. */
export function oxytocinFormSchema(profile: RangeProfileId) {
  const strengthRange = rangeOf(profile, INFUSION_INPUT_ID.STRENGTH);
  const infusionRateRange = rangeOf(profile, INFUSION_INPUT_ID.INFUSION_RATE);
  return rowsSchema<OxytocinRow>(
    {
      strength: z.string(),
      infusionRate: z.string(),
      infusionStatus: z.string(),
    },
    (row, issue) => {
      if (isBlank(row.strength)) issue('strength', 'Enter strength');
      else {
        const error = rangeError(row.strength, 'Strength', strengthRange);
        if (error) issue('strength', error);
      }
      if (isBlank(row.infusionRate)) {
        issue('infusionRate', 'Enter infusion rate');
      } else {
        const error = rangeError(
          row.infusionRate,
          'Infusion rate',
          infusionRateRange
        );
        if (error) issue('infusionRate', error);
      }
      if (isBlank(row.infusionStatus)) {
        issue('infusionStatus', 'Select infusion status');
      }
    }
  );
}

/** prescribe-iv-fluid: a type (named when "Other"), the profile's infusion rate range, and a status. */
export function ivFluidFormSchema(profile: RangeProfileId) {
  const infusionRateRange = rangeOf(profile, INFUSION_INPUT_ID.INFUSION_RATE);
  return rowsSchema<IvFluidRow>(
    {
      type: z.string(),
      otherType: z.string(),
      infusionRate: z.string(),
      infusionStatus: z.string(),
    },
    (row, issue) => {
      if (isBlank(row.type)) issue('type', 'Enter type');
      if (row.type === OTHER_IV_FLUID_TYPE) {
        if (isBlank(row.otherType)) issue('otherType', 'Enter other type');
        else if (row.otherType.trim().length > 15) {
          issue('otherType', 'Other type should be less than 15 characters');
        }
      }
      if (isBlank(row.infusionRate)) {
        issue('infusionRate', 'Enter infusion rate');
      } else {
        const error = rangeError(
          row.infusionRate,
          'Infusion rate',
          infusionRateRange
        );
        if (error) issue('infusionRate', error);
      }
      if (isBlank(row.infusionStatus)) {
        issue('infusionStatus', 'Select infusion status');
      }
    }
  );
}

/*
 * A prescription is stored as one string,
 * `Form | Name | Strength | dosage::unit | … | Remark` (serializeMedication()),
 * and the web, Android and mobile apps all read it back by splitting on
 * these. One typed into a free-text field shifts every field after it.
 */
const MEDICINE_SEPARATORS = ['|', '::'] as const;
const hasMedicineSeparator = (value: string) =>
  MEDICINE_SEPARATORS.some(separator => value.includes(separator));

export const medicationFormSchema = rowsSchema<MedicationRow>(
  {
    medicineName: z.string(),
    typeOfMedicine: z.string(),
    strength: z.string(),
    dosage: z.string(),
    dosageUnit: z.string(),
    frequency: z.string(),
    routeOfMedicine: z.string(),
    duration: z.string(),
    durationUnit: z.string(),
    remark: z.string(),
  },
  (row, issue) => {
    const required = (
      field: keyof MedicationRow & string,
      requiredMessage: string,
      maxLength: number,
      lengthMessage: string
    ) => {
      const value = String(row[field]).trim();
      if (!value) issue(field, requiredMessage);
      else if (value.length > maxLength) issue(field, lengthMessage);
    };

    required(
      'medicineName',
      'Enter medicine name',
      100,
      'Medicine name should be less than 100 characters'
    );
    required(
      'typeOfMedicine',
      'Enter type',
      15,
      'Type should be less than 15 characters'
    );
    required(
      'strength',
      'Enter strength',
      15,
      'Strength should be less than 15 characters'
    );
    required(
      'dosage',
      'Enter dosage',
      10,
      'Dosage should be less than 10 characters'
    );
    if (!isBlank(row.dosage) && negative(row.dosage)) {
      issue('dosage', 'Dosage cannot be negative');
    }
    required(
      'dosageUnit',
      'Enter dosage unit',
      10,
      'Dosage unit should be less than 10 characters'
    );
    required(
      'frequency',
      'Select frequency',
      25,
      'Frequency should be less than 25 characters'
    );
    required(
      'routeOfMedicine',
      'Select route',
      25,
      'Route should be less than 25 characters'
    );
    required(
      'duration',
      'Enter duration',
      15,
      'Duration should be less than 15 characters'
    );
    if (!isBlank(row.duration) && negative(row.duration)) {
      issue('duration', 'Duration cannot be negative');
    }
    required(
      'durationUnit',
      'Select duration unit',
      15,
      'Duration unit should be less than 15 characters'
    );
    if (row.remark.trim().length > 15) {
      issue('remark', 'Remark should be less than 15 characters');
    }

    /* The free-text fields: the medicine name and strength accept custom text. */
    const freeText: [keyof MedicationRow & string, string][] = [
      ['medicineName', 'Medicine name'],
      ['strength', 'Strength'],
      ['remark', 'Remark'],
    ];
    for (const [field, label] of freeText) {
      if (hasMedicineSeparator(String(row[field]))) {
        issue(field, `${label} cannot contain | or ::`);
      }
    }
  }
);

export type NoteFormValues = { rows: NoteRow[] };
export type OxytocinFormValues = { rows: OxytocinRow[] };
export type IvFluidFormValues = { rows: IvFluidRow[] };
export type MedicationFormValues = { rows: MedicationRow[] };
