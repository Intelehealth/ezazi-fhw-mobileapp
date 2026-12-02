import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `locationlist` — one row of the pull's location list.
 *
 * Keyed on `locationuuid`, NOT `uuid`. So is `tbl_location`, whose primary key
 * is `locationuuid`. This is the only list in the pull that does it.
 *
 * It carries `retired`, not `voided` — OpenMRS retires reference data rather
 * than voiding it. `tbl_location.retired` is a nullable integer with no
 * default, so unlike `voided` elsewhere there is no un-void hazard and no
 * reason to force the field. The table's own `voided` column is local and the
 * server never sends it.
 *
 * `locationlist` was empty in the pull captured 2026-12-02, so these three
 * fields come from the legacy DTO and the plan, not from a measured payload.
 * The writer is `replaceAllFromPull`, which swaps the whole table rather than
 * upserting row by row.
 */
export interface LocationDTO {
  locationUuid: string;
  name?: string | null;
  retired?: number | null;
}

/** Our field on the left, the server's key on the right. */
const LOCATION_KEYS: KeyMap<LocationDTO> = {
  locationUuid: 'locationuuid',
  name: 'name',
  retired: 'retired',
};

/** Reads one `locationlist` row into a `LocationDTO`. */
export const toLocationDTO = (row: Record<string, unknown>): LocationDTO =>
  renameKeys(row, LOCATION_KEYS);
