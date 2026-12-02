import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `visitlist` — one row of the pull's visit list.
 *
 * Two deliberate differences from the list in the old `pullDto.ts`:
 *
 * `voided` is here, and it is required. The server owns it, `tbl_visit.voided`
 * is `NOT NULL DEFAULT 0`, and an upsert that omits it un-voids a server-voided
 * visit on every re-sync — the legacy bug the explicit-column-set rule exists
 * to stop. Required means a mapper cannot forget it.
 *
 * `modified_date` is gone. The server sends it; we never take it. The row
 * mapper stamps `modified_date` when THIS device writes the row, because with
 * a patchy connection the server's timestamp says nothing about when the device
 * learned of the change. Declaring a field we must not use only invites someone
 * to use it.
 *
 * One trap for the row mapper: the server's key is `creator_uuid`, but the
 * column is `creator`.
 */
export interface VisitDTO {
  uuid: string;
  patientUuid?: string | null;
  visitTypeUuid?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  locationUuid?: string | null;
  creatorUuid?: string | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const VISIT_KEYS: KeyMap<VisitDTO> = {
  uuid: 'uuid',
  patientUuid: 'patientuuid',
  visitTypeUuid: 'visit_type_uuid',
  startDate: 'startdate',
  endDate: 'enddate',
  locationUuid: 'locationuuid',
  creatorUuid: 'creator_uuid',
  voided: 'voided',
};

/** Reads one `visitlist` row into a `VisitDTO`. */
export const toVisitDTO = (row: Record<string, unknown>): VisitDTO =>
  renameKeys(row, VISIT_KEYS);
