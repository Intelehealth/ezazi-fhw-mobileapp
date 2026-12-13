import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `encounterlist` — one row of the pull's encounter list.
 *
 * Measured against the pulls captured 2026-12-02: every row carried `uuid`,
 * `visituuid`, `encounter_type_uuid`, `provider_uuid`, `encounter_time`,
 * `syncd` and `voided`. `privacynotice_value` appeared on none of them; it is
 * declared because the legacy `EncounterDTO.java` does and `tbl_encounter` has
 * the column, so it is a field with no value on these rows rather than one the
 * server dropped.
 *
 * `visituuid` is run together here. `visitAttributeList` spells the same link
 * `visit_uuid`. Both are in the one payload.
 *
 * `voided` is required: the server owns it and the column is
 * `NOT NULL DEFAULT 0`, so an upsert that omits it un-voids a server-voided
 * encounter on every re-sync.
 */
export interface EncounterDTO {
  uuid: string;
  visitUuid?: string | null;
  encounterTypeUuid?: string | null;
  encounterTime?: string | null;
  providerUuid?: string | null;
  privacyNoticeValue?: string | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const ENCOUNTER_KEYS: KeyMap<EncounterDTO> = {
  uuid: 'uuid',
  visitUuid: 'visituuid',
  encounterTypeUuid: 'encounter_type_uuid',
  encounterTime: 'encounter_time',
  providerUuid: 'provider_uuid',
  privacyNoticeValue: 'privacynotice_value',
  voided: 'voided',
};

/** Reads one `encounterlist` row into an `EncounterDTO`. */
export const toEncounterDTO = (row: Record<string, unknown>): EncounterDTO =>
  renameKeys(row, ENCOUNTER_KEYS);
