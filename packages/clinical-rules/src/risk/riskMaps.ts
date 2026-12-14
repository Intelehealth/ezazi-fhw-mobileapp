import { POSTPARTUM_SECTION_ID, STAGE } from '../constants';
import type { ConceptKey, PostpartumConceptKey, PostpartumFieldId, StageId } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import { LABOUR_RISK_MAP } from './labourRiskMap';
import { POSTPARTUM_RISK_MAP } from './postpartumRiskMap';
import type { PostpartumRiskEntry, RiskFieldId, RiskMapEntry } from './types';

/** The Stage 4 map as one list: woman section first, then newborn (Android `STAGE_3_WOMAN` + `STAGE_3_NEWBORN`). */
const POSTPARTUM_ENTRIES: readonly PostpartumRiskEntry[] = deepFreeze([
  ...POSTPARTUM_RISK_MAP[POSTPARTUM_SECTION_ID.WOMAN_MONITORING],
  ...POSTPARTUM_RISK_MAP[POSTPARTUM_SECTION_ID.NEWBORN_MONITORING],
]);

/**
 * The risk map a stage is coded and scored with: Stages 1 and 2 share ONE map (the same array),
 * Stage 4 (postpartum) has its own. Throws for an unknown stage (programmer error).
 */
export function getRiskMap(stage: StageId): readonly RiskMapEntry[] {
  switch (stage) {
    case STAGE.STAGE1:
    case STAGE.STAGE2:
      return LABOUR_RISK_MAP;
    case STAGE.STAGE4:
      return POSTPARTUM_ENTRIES;
    default: {
      const unknown: never = stage;
      throw new RangeError(`Unknown stage: ${String(unknown)}`);
    }
  }
}

/**
 * What the visit risk score counts: the union of both maps, one entry per field (Android
 * `RiskConcepts.ALL_RISK_CONCEPTS` = Stage 1/2 + woman + newborn, a set of concepts). The mother's
 * pulse, BP and temperature are already in the Stage 1/2 map, so the union keeps that entry (same
 * concept, same weight and group); 39 entries.
 */
export const ALL_RISK_MAP: readonly RiskMapEntry[] = deepFreeze(
  [...LABOUR_RISK_MAP, ...POSTPARTUM_ENTRIES].filter(
    (candidate, index, all) => all.findIndex((other) => other.fieldId === candidate.fieldId) === index,
  ),
);

/** The Stage 4 risk fields, woman then newborn (Android `STAGE_3_WOMAN` + `STAGE_3_NEWBORN`). */
export const POSTPARTUM_RISK_FIELD_IDS: readonly PostpartumFieldId[] = deepFreeze(POSTPARTUM_ENTRIES.map((e) => e.fieldId));

/** Every field the risk score counts, once each, in Android's `ALL_RISK_CONCEPTS` order. */
export const ALL_RISK_FIELD_IDS: readonly RiskFieldId[] = deepFreeze(ALL_RISK_MAP.map((e) => e.fieldId));

const CONCEPT_BY_FIELD = new Map<RiskFieldId, ConceptKey | PostpartumConceptKey>(
  ALL_RISK_MAP.map((e) => [e.fieldId, e.conceptKey]),
);

/** The app concept constant a risk field is stored under, so an app can read the latest obs per concept. */
export function getRiskConceptKey(fieldId: RiskFieldId): ConceptKey | PostpartumConceptKey {
  const key = CONCEPT_BY_FIELD.get(fieldId);
  if (key === undefined) throw new RangeError(`Not a risk field: ${String(fieldId)}`);
  return key;
}

/** The risk map entry the score uses for a field, or null when the field does not count. */
export function findRiskEntry(fieldId: string): RiskMapEntry | null {
  return ALL_RISK_MAP.find((e) => e.fieldId === fieldId) ?? null;
}
