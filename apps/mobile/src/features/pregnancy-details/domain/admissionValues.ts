import {
  OBS_ACTIVE_LABOR_DIAGNOSED,
  OBS_ADMISSION_DATE,
  OBS_ADMISSION_TIME,
  OBS_BED_NUMBER,
  OBS_EDD,
  OBS_GRAVIDA,
  OBS_HOSPITAL_ID,
  OBS_LABOR_ONSET,
  OBS_LMP,
  OBS_MEMBRANE_RUPTURED_TIMESTAMP,
  OBS_PARITY,
  OBS_PRIMARY_DOCTOR,
  OBS_RISK_FACTORS,
  OBS_SECONDARY_DOCTOR,
} from '@/core/db/constants/obs';
import type { AdmissionConcept } from '@/core/db/repositories/obs';

import type { PregnancyDetailsFormValues } from './pregnancyDetailsForm.schema';
import { joinRiskFactors } from './riskFactors';

/**
 * Stored admission values, byte for byte as the legacy writes them
 * (ObstetricValueFormats.kt, AdmissionValues.kt). The server and the legacy
 * app read these exact strings, so never change a format here.
 */

/** Between a doctor's id and name: `useruuid@#@given family`. */
export const DOCTOR_SEPARATOR = '@#@';

/** Secondary doctor's first row (id, then name half). `NA` is also the blank bed. */
export const NOT_APPLICABLE = 'NA';
export const NOT_APPLICABLE_FULL_TEXT = 'Not Applicable';

export const MEMBRANE_OPTION_KNOWN = 'Known';
export const MEMBRANE_OPTION_UNKNOWN = 'Unknown';
export const MEMBRANE_OPTION_INTACT = 'Intact';

/** The ruptured-membrane choices, in screen order (arrays_ezazi.xml:307-311). */
export const MEMBRANE_OPTIONS = [
  MEMBRANE_OPTION_KNOWN,
  MEMBRANE_OPTION_UNKNOWN,
  MEMBRANE_OPTION_INTACT,
] as const;

/** What Unknown and Intact store. Known stores its date and time. */
export const MEMBRANE_UNKNOWN = 'U';
export const MEMBRANE_INTACT = 'I';

export const ONSET_SPONTANEOUS = 'Spontaneous';
export const ONSET_INDUCED = 'Induced';

/** Comma, no space. */
export function formatParity(births: string, abortions: string): string {
  return `${births},${abortions}`;
}

/** One space between; the stored time brings its own trailing space. */
export function formatTimestamp(date: string, time: string): string {
  return `${date} ${time}`;
}

/** Case-sensitive, and Known is the else branch, as the legacy. */
export function formatMembraneRuptured(choice: string, date: string, time: string): string {
  if (choice === MEMBRANE_OPTION_UNKNOWN) return MEMBRANE_UNKNOWN;
  if (choice === MEMBRANE_OPTION_INTACT) return MEMBRANE_INTACT;
  return formatTimestamp(date, time);
}

/** `useruuid@#@given family`; the secondary's Not Applicable is `NA@#@Not Applicable`. */
export function formatDoctor(uuid: string, name: string): string {
  return `${uuid}${DOCTOR_SEPARATOR}${name}`;
}

/** Exactly '' becomes `NA` (Kotlin `ifEmpty`). The box takes no spaces. */
export function formatBedNumber(value: string): string {
  return value === '' ? NOT_APPLICABLE : value;
}

/** Kotlin's `toIntOrNull() ?: 0` (the legacy `parseSafe`): not a whole number is 0. */
export function parseCount(value: string): number {
  return /^[+-]?\d+$/.test(value) ? Number(value) : 0;
}

/** Births + abortions + this pregnancy, as the text shown and stored. */
export function computeGravida(births: string, abortions: string): string {
  return String(parseCount(births) + parseCount(abortions) + 1);
}

/** Concept uuid → stored value, ready for the admission save. */
export type PackedAdmissionValues = Partial<Record<AdmissionConcept, string>>;

/**
 * The legacy AdmissionValues.pack, minus Hospital / Maternity. A value that is
 * empty or only spaces is left out (OpenMRS rejects a valueless obs); a kept
 * value is never trimmed. Keys keep the legacy order.
 */
export function packAdmissionValues(form: PregnancyDetailsFormValues): PackedAdmissionValues {
  const { admission, obstetric, labour } = form;
  const packed: [AdmissionConcept, string][] = [
    [OBS_ADMISSION_DATE, admission.admissionDate],
    [OBS_ADMISSION_TIME, admission.admissionTime],
    [OBS_PARITY, formatParity(obstetric.births, obstetric.abortions)],
    [OBS_LABOR_ONSET, labour.labourOnset],
    [OBS_ACTIVE_LABOR_DIAGNOSED, formatTimestamp(labour.activeLabourDate, labour.activeLabourTime)],
    [
      OBS_MEMBRANE_RUPTURED_TIMESTAMP,
      formatMembraneRuptured(labour.membraneChoice, labour.membraneDate, labour.membraneTime),
    ],
    [OBS_RISK_FACTORS, joinRiskFactors(obstetric.riskFactors, obstetric.otherRiskFactors)],
    [OBS_PRIMARY_DOCTOR, formatDoctor(admission.primaryDoctorUuid, admission.primaryDoctorName)],
  ];
  if (admission.secondaryDoctorName !== '') {
    packed.push([
      OBS_SECONDARY_DOCTOR,
      formatDoctor(admission.secondaryDoctorUuid, admission.secondaryDoctorName),
    ]);
  }
  packed.push(
    [OBS_BED_NUMBER, formatBedNumber(admission.bedNumber)],
    [OBS_GRAVIDA, computeGravida(obstetric.births, obstetric.abortions)],
    [OBS_LMP, obstetric.lmp],
    [OBS_EDD, obstetric.edd],
    [OBS_HOSPITAL_ID, admission.hospitalId],
  );

  const values: PackedAdmissionValues = {};
  for (const [concept, value] of packed) {
    if (value.trim() !== '') values[concept] = value;
  }
  return values;
}
