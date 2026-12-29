import { DELIVERY_FIELD_ID as F, DELIVERY_STORED_KEY, DELIVERY_VALUE as V } from '../constants';
import type { DeliveryConceptKey, DeliveryFieldId } from '../constants';
import { javaTrim } from '../internal/javaTrim';
import { DELIVERY_FIELDS } from './deliveryFields';
import type { DeliveryInput } from './types';

/** One stored Stage 3 obs, by the concept key the app resolved from its uuid. */
export interface StoredDeliveryObs {
  readonly conceptKey: DeliveryConceptKey;
  readonly value: string;
}

/** The input a concept is stored under (the main input; "Please specify" texts live inside its value). */
const FIELD_OF_CONCEPT: ReadonlyMap<DeliveryConceptKey, DeliveryFieldId> = new Map(
  DELIVERY_FIELDS.filter((field) => field.conceptKey !== null).map((field) => [field.conceptKey!, field.id]),
);

/** "main - details" → [main, details]: the first " - " (no option value contains one; `encodeWithDetails`). */
function splitDetails(stored: string): [string, string | null] {
  const at = stored.indexOf(V.DETAILS_SEPARATOR);
  return at < 0 ? [stored, null] : [stored.slice(0, at), stored.slice(at + V.DETAILS_SEPARATOR.length)];
}

const QUOTED = /"((?:[^"\\]|\\.)*)"/g;

/**
 * Reads Android's congenital-anomaly text back (`encodeCongenitalAnomaly`): the same key twice, first the Yes / No,
 * then the list, so `JSON.parse` (last key wins) would lose the answer. Read by position instead.
 */
function readCongenital(stored: string): { answer: string | null; types: string[]; other: string | null } {
  const key = DELIVERY_STORED_KEY.CONGENITAL_ANOMALY;
  const answer = new RegExp(`"${key}":\\s*"([^"]*)"`).exec(stored)?.[1] ?? null;
  const list = new RegExp(`"${key}":\\s*\\[([^\\]]*)\\]`).exec(stored)?.[1] ?? '';
  const types = [...list.matchAll(QUOTED)].map((match) => match[1]!);
  const other = new RegExp(`"${DELIVERY_STORED_KEY.OTHER_TEXT}":\\s*"(.*)"\\s*\\}\\s*$`).exec(stored)?.[1] ?? null;
  return { answer, types, other };
}

/**
 * The form input a saved delivery was built from: the inverse of `buildDeliveryObs` (Android's stored formats,
 * `storage/deliveryText.ts`), for the summary and for Edit (added 2026-12-29; Android cannot edit a saved delivery).
 * Only what was stored comes back: a hidden input stays empty. Unknown concepts are ignored.
 */
export function readDeliveryObs(stored: readonly StoredDeliveryObs[]): DeliveryInput {
  const input: Partial<Record<DeliveryFieldId, string | string[]>> = {};

  for (const { conceptKey, value: raw } of stored) {
    const field = FIELD_OF_CONCEPT.get(conceptKey);
    const value = javaTrim(raw);
    if (!field || value === '') continue;

    switch (field) {
      case F.MODE_OF_DELIVERY: {
        const [main, details] = splitDetails(value);
        input[F.MODE_OF_DELIVERY] = main;
        if (details !== null) input[F.MODE_OF_DELIVERY_OTHER] = details;
        break;
      }
      case F.PLACENTA_ABNORMALITY: {
        const [main, details] = splitDetails(value);
        input[F.PLACENTA_ABNORMALITY] = main;
        if (details !== null) input[F.PLACENTA_ABNORMALITY_DETAILS] = details;
        break;
      }
      case F.AMTSL: {
        const [list, details] = splitDetails(value);
        input[F.AMTSL] = list.split(V.LIST_SEPARATOR).map((item) => javaTrim(item)).filter((item) => item !== '');
        if (details !== null) input[F.AMTSL_OTHER] = details;
        break;
      }
      case F.BIRTH_TYPE: {
        const prefix = `${V.STILLBIRTH}${V.STILLBIRTH_TYPE_SEPARATOR}`;
        if (value.startsWith(prefix)) {
          input[F.BIRTH_TYPE] = V.STILLBIRTH;
          input[F.STILLBIRTH_TYPE] = value.slice(prefix.length);
        } else {
          input[F.BIRTH_TYPE] = value;
        }
        break;
      }
      case F.CONGENITAL_ANOMALY: {
        const { answer, types, other } = readCongenital(value);
        if (answer !== null) input[F.CONGENITAL_ANOMALY] = answer;
        if (types.length > 0) input[F.CONGENITAL_ANOMALY_TYPES] = types;
        if (other !== null) input[F.CONGENITAL_ANOMALY_OTHER] = other;
        break;
      }
      default:
        input[field] = value;
    }
  }
  return input;
}
