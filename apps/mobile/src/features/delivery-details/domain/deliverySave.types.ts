import type { BirthWeightBounds, DeliveryInput, DeliveryValidationError, DeliveryWarning } from '@ezazi/clinical-rules';

import type { WriterIdentity } from '@/core/session/writerIdentity';

/** What the Stage 3 form hands over when the nurse saves. */
export interface SaveDeliveryInput {
  visitUuid: string;
  /** The answers, dates `dd/MM/yyyy` and times `HH:mm`, keyed by the package's input ids. */
  input: DeliveryInput;
  /** When the form was opened: the delivery encounter's time (Android, `createEncounterDto`). */
  openedAtMs: number;
  /** The admin's birth weight limits through `useBirthWeightBounds()`; absent: no range, as Android. */
  birthWeightBounds?: BirthWeightBounds;
  writer: WriterIdentity;
  /** The save moment: the first postpartum card's time and the obs `created_date`. */
  now: number;
}

/**
 * - `saved`: everything was written in one transaction.
 * - `alreadySaved`: this visit already has a delivery (or its first postpartum card); nothing was written.
 * - `invalid`: the package refused the answers; nothing was written. Errors are in Android's order.
 * - `failed`: the write threw and was rolled back; nothing was written. The form keeps its input (labour ADR-0007).
 */
export type SaveDeliveryResult =
  | {
      kind: 'saved';
      encounterUuid: string;
      warnings: readonly DeliveryWarning[];
    }
  | { kind: 'alreadySaved' }
  | { kind: 'invalid'; errors: readonly DeliveryValidationError[] }
  | { kind: 'failed'; error: unknown };

/** What the form needs to know about the visit before it opens or saves. */
export interface DeliveryContextRead {
  /** The visit's ACTIVE_LABOR_DIAGNOSED value as stored (`dd/MM/yyyy <time>`), or null when none. */
  activeLabourDiagnosed: string | null;
  /* 2026-12-28: obsRepo.hasStage3ObsForVisit does not check encounter.voided (owner's code, kept as written).
  A non-voided delivery encounter with at least one obs exists. */
  /** A delivery encounter with at least one non-voided obs exists (the encounter itself may be voided). */
  deliveryExists: boolean;
  /** The first postpartum card (`Stage3_Hour1_1`) exists. */
  postpartumStarted: boolean;
}

/** What Edit hands over when the nurse taps Update (2026-12-29). The delivery encounter keeps its time. */
export interface UpdateDeliveryInput {
  visitUuid: string;
  /** All the answers as the form now holds them; the locked inputs are taken from the stored delivery. */
  input: DeliveryInput;
  birthWeightBounds?: BirthWeightBounds;
  writer: WriterIdentity;
  /** The update moment: `created_date` of a newly answered input; rewritten rows keep theirs. */
  now: number;
}

/**
 * - `updated`: the changed rows were rewritten, new answers added, answers now hidden voided, in one transaction.
 * - `unchanged`: the answers are the stored ones; nothing was written.
 * - `notEditable`: no saved delivery, the visit is closed, or the writer does not hold the visit; nothing was written.
 * - `invalid` / `failed`: as for a save.
 */
export type UpdateDeliveryResult =
  | { kind: 'updated'; rewritten: number; added: number; voided: number; warnings: readonly DeliveryWarning[] }
  | { kind: 'unchanged' }
  | { kind: 'notEditable'; reason: 'noDelivery' | 'visitClosed' | 'notVisitHolder' }
  | { kind: 'invalid'; errors: readonly DeliveryValidationError[] }
  | { kind: 'failed'; error: unknown };
