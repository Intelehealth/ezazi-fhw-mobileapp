import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `providerAttributeList` — one row of the pull's provider attribute list.
 *
 * One wire shape, two destination tables. `upsertManyFromPull` sends a row to
 * `tbl_dr_speciality` when its `attributeTypeUuid` is `PROVIDER_SPECIALITY`,
 * and to `tbl_provider_attribute` otherwise. Both tables have these same five
 * columns. That routing is the writer's; this interface describes the row as
 * it arrives.
 *
 * Measured on the first-sync pull captured 2026-12-02: all 493 rows carried
 * exactly these five keys, `voided` an integer. `voided` is required on the
 * same rule as the other lists: the server owns it and the column is
 * `NOT NULL DEFAULT 0`.
 */
export interface ProviderAttributeListDTO {
  uuid: string;
  providerUuid?: string | null;
  attributeTypeUuid?: string | null;
  value?: string | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const PROVIDER_ATTRIBUTE_KEYS: KeyMap<ProviderAttributeListDTO> = {
  uuid: 'uuid',
  providerUuid: 'provideruuid',
  attributeTypeUuid: 'attributetypeuuid',
  value: 'value',
  voided: 'voided',
};

/** Reads one `providerAttributeList` row into a `ProviderAttributeListDTO`. */
export const toProviderAttributeListDTO = (
  row: Record<string, unknown>,
): ProviderAttributeListDTO => renameKeys(row, PROVIDER_ATTRIBUTE_KEYS);
