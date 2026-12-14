import { resolveBirthWeightBounds, type BirthWeightBounds } from '@ezazi/clinical-rules';
import type { FieldPath, PublishedConfig } from '@ezazi/schemas';
import { listFields } from '@ezazi/schemas';
import type { ConfigIssue } from './issues';

/** The config path of the birth weight field: the one number a Stage 3 field takes from the admin. */
export const BIRTH_WEIGHT_PATH: FieldPath = 'stage3.newbornDetails.birthWeight';

/**
 * The birth weight limits (grams) the admin sent, through the clinical-rules guardrails. Android has no range and
 * the code has no default, so an empty result means no limit. This is NOT held back by the clinical sign-off switch
 * (`applyClinicalOverrides`): that switch guards numbers that already have a code layer (profile, Android base) to
 * protect; here the admin is the only owner (decided 2026-12-09). A bad side drops only itself and is logged
 * (`birthWeightBound`); it never rejects the document. A min not below the max is put back to the app's own value (none) with the rest of the field's validation intact, by field-level tolerance (ADR-0009, `repairRule`).
 */
export function resolveBirthWeight(document: PublishedConfig, issues: ConfigIssue[]): BirthWeightBounds {
  const field = listFields(document).find(({ path }) => path === BIRTH_WEIGHT_PATH)?.field;
  const result = resolveBirthWeightBounds(field?.validation);
  for (const issue of result.issues) issues.push({ kind: 'birthWeightBound', issue });
  return result.bounds;
}
