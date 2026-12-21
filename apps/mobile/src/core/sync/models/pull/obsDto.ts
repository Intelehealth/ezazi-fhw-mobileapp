import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `obslist` — one row of the pull's observation list.
 *
 * Two fields that cost a round of debugging each:
 *
 * `creator` is a NUMBER on the wire (`"creator": 2404`) — an OpenMRS user id,
 * nothing to do with `creatorUuid`, which is a string uuid on the same row.
 * `tbl_obs.creator` is TEXT, so the row mapper converts. The first port of
 * this list typed it `string | null` and it would have parsed to a number
 * sitting in a string-typed field.
 *
 * `obsDatetime` is lowercase `o`, capital `D`, **lowercase `t`**. Settled with
 * the server on 2026-10-12. Do not add a fallback to `ObsDatetime`.
 *
 * Two column names differ from the wire and belong to the row mapper, not
 * here: `obsServerModifiedDate` lands in `obsservermodifieddate`, and
 * `obsDatetime` lands in `created_date`.
 *
 * `comment` arrives on some rows only, sometimes as `""`. This list sends no
 * `syncd`. `voided: 1` rows are real in the capture, so the voided path is
 * live.
 */
export interface ObsDTO {
  uuid: string;
  encounterUuid?: string | null;
  conceptUuid?: string | null;
  value?: string | null;
  comment?: string | null;
  /** A number on the wire. `tbl_obs.creator` is TEXT — the row mapper converts. */
  creator?: number | null;
  creatorUuid?: string | null;
  obsServerModifiedDate?: string | null;
  obsDatetime?: string | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const OBS_KEYS: KeyMap<ObsDTO> = {
  uuid: 'uuid',
  encounterUuid: 'encounteruuid',
  conceptUuid: 'conceptuuid',
  value: 'value',
  comment: 'comment',
  creator: 'creator',
  creatorUuid: 'creatoruuid',
  obsServerModifiedDate: 'obsServerModifiedDate',
  obsDatetime: 'obsDatetime',
  voided: 'voided',
};

/** Reads one `obslist` row into an `ObsDTO`. */
export const toObsDTO = (row: Record<string, unknown>): ObsDTO => renameKeys(row, OBS_KEYS);
