import { z } from 'zod';

import {
  hoursAgo,
  isAfterToday,
  parseStoredDate,
  parseStoredDateTime,
  startOfDayDaysAgo,
  weeksAgo,
} from '@/core/utils/datetime';
import { MEMBRANE_OPTION_KNOWN, parseCount } from './admissionValues';

type Translate = (key: string) => string;

const NAMESPACE = 'pregnancyDetails.errors';

/** One failure, painted on `field`, with the legacy text under `key`. */
function addError<T>(
  ctx: z.RefinementCtx<T>,
  t: Translate,
  field: keyof T & string,
  key: string,
): void {
  ctx.addIssue({ code: 'custom', path: [field], message: t(`${NAMESPACE}.${key}`) });
}

function admissionSection(t: Translate) {
  return z
    .object({
      admissionDate: z.string(), // dd/MM/yyyy
      admissionTime: z.string(), // "HH:mm ", trailing space kept
      hospitalId: z.string(),
      bedNumber: z.string(),
      primaryDoctorUuid: z.string(), // the doctor's useruuid
      primaryDoctorName: z.string(), // "given family"
      secondaryDoctorUuid: z.string(), // useruuid, or 'NA' for Not Applicable
      secondaryDoctorName: z.string(),
    })
    .superRefine((form, ctx) => {
      // AdmissionValidator.kt:22-47 and :141-143. Hospital ID, bed and secondary have no rule.
      const admitted = parseStoredDate(form.admissionDate);
      if (form.admissionDate === '' || admitted === null || isAfterToday(form.admissionDate)) {
        addError(ctx, t, 'admissionDate', 'admissionDate');
      } else if (admitted.getTime() < startOfDayDaysAgo(10).getTime()) {
        addError(ctx, t, 'admissionDate', 'admissionDateFloor');
      }
      if (form.admissionTime.trim() === '') {
        addError(ctx, t, 'admissionTime', 'admissionTime');
      } else if (form.admissionDate !== '') {
        const at = parseStoredDateTime(form.admissionDate, form.admissionTime);
        if (at !== null && at.getTime() > Date.now()) {
          addError(ctx, t, 'admissionTime', 'admissionTime');
        }
      }
      if (form.primaryDoctorName === '') {
        addError(ctx, t, 'primaryDoctorName', 'primaryDoctor');
      }
    });
}

function obstetricSection(t: Translate) {
  return z
    .object({
      lmp: z.string(), // dd/MM/yyyy
      edd: z.string(), // set from the LMP, never typed
      births: z.string(), // digits only
      abortions: z.string(), // digits only
      riskFactors: z.array(z.string()), // picked labels, in tap order
      otherRiskFactors: z.array(z.string()), // typed, added with + Add
      otherRiskDraft: z.string(), // the Other box until + Add or Continue; never stored
    })
    .superRefine((form, ctx) => {
      // AdmissionValidator.kt:68-78 and :125-139. Risk factors have no rule (not required).
      const lmp = parseStoredDate(form.lmp);
      if (form.lmp === '') {
        addError(ctx, t, 'lmp', 'lmpRequired');
      } else if (lmp !== null && isAfterToday(form.lmp)) {
        addError(ctx, t, 'lmp', 'lmpFuture');
      } else if (lmp !== null && lmp.getTime() < weeksAgo(44).getTime()) {
        addError(ctx, t, 'lmp', 'lmpRange');
      }
      if (form.births === '') {
        addError(ctx, t, 'births', 'parityRequired');
      } else if (parseCount(form.births) > 15) {
        addError(ctx, t, 'births', 'parityLimit');
      }
      if (form.abortions === '') {
        addError(ctx, t, 'abortions', 'abortionsRequired');
      } else if (parseCount(form.abortions) > 8) {
        addError(ctx, t, 'abortions', 'abortionsLimit');
      }
    });
}

function labourSection(t: Translate) {
  return z
    .object({
      labourOnset: z.string(), // 'Spontaneous' or 'Induced'
      activeLabourDate: z.string(),
      activeLabourTime: z.string(),
      membraneChoice: z.string(), // 'Known', 'Unknown' or 'Intact'
      membraneDate: z.string(), // only for Known
      membraneTime: z.string(), // only for Known
    })
    .superRefine((form, ctx) => {
      // AdmissionValidator.kt:49-66, :80-107 and :145-147.
      if (form.labourOnset === '') {
        addError(ctx, t, 'labourOnset', 'labourOnsetRequired');
      }
      if (form.activeLabourDate === '' || isAfterToday(form.activeLabourDate)) {
        addError(ctx, t, 'activeLabourDate', 'activeLabourDate');
      }
      if (form.activeLabourTime.trim() === '') {
        addError(ctx, t, 'activeLabourTime', 'activeLabourTime');
      } else if (form.activeLabourDate !== '') {
        const at = parseStoredDateTime(form.activeLabourDate, form.activeLabourTime);
        if (at !== null && (at.getTime() > Date.now() || at.getTime() < hoursAgo(15).getTime())) {
          addError(ctx, t, 'activeLabourTime', 'activeLabourWindow');
        }
      }
      if (form.membraneChoice === '') {
        addError(ctx, t, 'membraneChoice', 'rupturedChoice');
      }
      if (form.membraneChoice === MEMBRANE_OPTION_KNOWN) {
        if (form.membraneDate === '') {
          addError(ctx, t, 'membraneDate', 'rupturedDate');
        } else if (isAfterToday(form.membraneDate)) {
          addError(ctx, t, 'membraneDate', 'rupturedDateFuture');
        }
        if (form.membraneTime.trim() === '') {
          addError(ctx, t, 'membraneTime', 'rupturedTime');
        } else {
          const at = parseStoredDateTime(form.membraneDate, form.membraneTime);
          if (at !== null && at.getTime() > Date.now()) {
            addError(ctx, t, 'membraneTime', 'rupturedTime');
          }
        }
      }
    });
}

/**
 * The whole Pregnancy Details form, one section per data step, so each Continue
 * validates only its own (`trigger('admission')`). Strings, as registration's form;
 * the two risk lists are arrays. Rules: AdmissionValidator.kt, one superRefine per section.
 */
export function createPregnancyDetailsFormSchema(t: Translate) {
  return z.object({
    admission: admissionSection(t),
    obstetric: obstetricSection(t),
    labour: labourSection(t),
  });
}

export type PregnancyDetailsFormValues = z.infer<
  ReturnType<typeof createPregnancyDetailsFormSchema>
>;

/** The three sections a Continue validates. Review has none. */
export type PregnancyDetailsSection = keyof PregnancyDetailsFormValues;

export const EMPTY_PREGNANCY_DETAILS_FORM: PregnancyDetailsFormValues = {
  admission: {
    admissionDate: '',
    admissionTime: '',
    hospitalId: '',
    bedNumber: '',
    primaryDoctorUuid: '',
    primaryDoctorName: '',
    secondaryDoctorUuid: '',
    secondaryDoctorName: '',
  },
  obstetric: {
    lmp: '',
    edd: '',
    births: '',
    abortions: '',
    riskFactors: [],
    otherRiskFactors: [],
    otherRiskDraft: '',
  },
  labour: {
    labourOnset: '',
    activeLabourDate: '',
    activeLabourTime: '',
    membraneChoice: '',
    membraneDate: '',
    membraneTime: '',
  },
};
