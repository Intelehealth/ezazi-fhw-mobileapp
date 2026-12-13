import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `visitAttributeList` — one row of the pull's visit attribute list.
 *
 * Five fields, measured: every one of the 22 rows in a pull captured against
 * the test server on 2026-12-02 carried exactly these, and no `syncd`.
 *
 * `visit_uuid` is snake-cased here, while `encounterlist` spells the same link
 * `visituuid`. Both arrive in the same payload and our tables copy the split —
 * `tbl_visit_attribute.visit_uuid` against `tbl_encounter.visituuid`. Do not
 * regularise either one.
 *
 * `voided` is required for the same reason it is on `PatientDTO` and
 * `VisitDTO`: the server owns it, the column is `NOT NULL DEFAULT 0`, and an
 * upsert that omits it un-voids a server-voided row on every re-sync.
 *
 * The pull writer does NOT store every row it is handed: `upsertManyFromPull`
 * inserts only the types in `PULLED_VISIT_ATTRIBUTE_TYPES`, reports the rest as
 * `skipped`, and updates a pair it already holds whatever its type. That filter
 * is the writer's; this interface describes what arrives, not what we keep.
 */
export interface VisitAttributeDTO {
  uuid: string;
  visitUuid?: string | null;
  visitAttributeTypeUuid?: string | null;
  value?: string | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const VISIT_ATTRIBUTE_KEYS: KeyMap<VisitAttributeDTO> = {
  uuid: 'uuid',
  visitUuid: 'visit_uuid',
  visitAttributeTypeUuid: 'visit_attribute_type_uuid',
  value: 'value',
  voided: 'voided',
};

/** Reads one `visitAttributeList` row into a `VisitAttributeDTO`. */
export const toVisitAttributeDTO = (row: Record<string, unknown>): VisitAttributeDTO =>
  renameKeys(row, VISIT_ATTRIBUTE_KEYS);
