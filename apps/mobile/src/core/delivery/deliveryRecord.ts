import { buildDeliverySummary, readDeliveryObs, DELIVERY_CONCEPT_KEY } from '@ezazi/clinical-rules';
import type { DeliveryConceptKey, DeliveryInput, DeliverySummary, StoredDeliveryObs } from '@ezazi/clinical-rules';

import * as obsConcepts from '@/core/db/constants/obs';
import { DELIVERY_OUTCOME_STAGE3 } from '@/core/db/constants/encounter';
import { encounterRepo, obsRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';

/** A visit's saved delivery: what the summary shows and what Edit starts from. */
export interface DeliveryRecord {
  readonly encounterUuid: string;
  readonly input: DeliveryInput;
  readonly summary: DeliverySummary;
}

const CONCEPTS: Readonly<Record<DeliveryConceptKey, string>> = obsConcepts;
const KEY_OF_CONCEPT: ReadonlyMap<string, DeliveryConceptKey> = new Map(
  Object.values(DELIVERY_CONCEPT_KEY).map((key) => [CONCEPTS[key], key]),
);

/**
 * The visit's saved delivery (its DELIVERY_OUTCOME_STAGE3 encounter and live obs), read back into the form input
 * and the summary, or null when none is saved. Shared by the delivery screen (success dialog, Edit) and the labour
 * Timeline (DELIVERY RECORDED card), which may not import each other (added 2026-12-29). Reads only.
 */
export function readDeliveryRecord(visitUuid: string, on: DbHandle): DeliveryRecord | null {
  const delivery = encounterRepo.findLatestByVisitAndType(visitUuid, DELIVERY_OUTCOME_STAGE3, on);
  if (!delivery) return null;

  const stored: StoredDeliveryObs[] = obsRepo.listByEncounter(delivery.uuid, on).flatMap((row) => {
    const conceptKey = row.conceptuuid ? KEY_OF_CONCEPT.get(row.conceptuuid) : undefined;
    return conceptKey && row.value !== null ? [{ conceptKey, value: row.value }] : [];
  });
  const input = readDeliveryObs(stored);
  return { encounterUuid: delivery.uuid, input, summary: buildDeliverySummary(input) };
}
