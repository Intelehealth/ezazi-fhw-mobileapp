import { toEncounterDTO } from './encounterDto';
import { toLocationDTO } from './locationDto';
import { toObsDTO } from './obsDto';
import { toPatientAttributesDTO } from './patientAttributesDto';
import { toPatientDTO } from './patientDto';
import { toProviderAttributeListDTO } from './providerAttributeListDto';
import { toProviderDTO } from './providerDto';
import { toVisitAttributeDTO } from './visitAttributeDto';
import { toVisitDTO } from './visitDto';

/**
 * The pull response, exactly as it arrives.
 *
 * This is the RAW envelope. Its rows are unmapped: each list holds plain
 * parsed JSON, and the `toXxxDTO` readers in the sibling files turn a row into
 * our names. That is why the keys here are the server's and not camelCased
 * like the fields inside a row — these nine names are a routing table, matched
 * in three places that must agree (this response, the zip entry filenames the
 * archive reader uses, and the ignore list below). A second vocabulary for the
 * same routing decision is how a whole table goes missing in silence.
 *
 * Measured against a pull captured 2026-12-02. The plan calls this file
 * `pullResponse.ts`; it lives here instead, with the row shapes split out one
 * per file.
 */

/** One unmapped row. Pass it to the matching `toXxxDTO`. */
export type RawRow = Record<string, unknown>;

export interface PullResponse {
  status: string;
  data: PullData;
}

export interface PullData {
  /**
   * The delta cursor, in the SERVER's clock. Store it and send it back as-is
   * on the next pull. Never compare it to `Date.now()` and never reformat it.
   * A fresh install asks from `'2006-08-22 22:21:48'` (the stored epoch, trimmed
   * at the wire by `pullDataUrl`), and the server answers that with everything,
   * which is why the initial sync is a zip rather than a separate endpoint.
   */
  pullexecutedtime?: string | null;

  /** The NEXT page, or -1 for "no more". Absent from the 2026-12-02 capture. */
  pageNo?: number;

  /** Carried on every page; nothing reads it. Absent from the same capture. */
  totalCount?: number;

  patientlist?: RawRow[];
  patientAttributesList?: RawRow[];
  visitlist?: RawRow[];
  visitAttributeList?: RawRow[];
  encounterlist?: RawRow[];
  obslist?: RawRow[];
  locationlist?: RawRow[];
  providerlist?: RawRow[];
  providerAttributeList?: RawRow[];
}

/**
 * Every list we consume, and the reader for its rows.
 *
 * This object IS the list-key registry: `Object.keys` gives the nine names the
 * archive reader routes zip entries onto, so there is no second copy to drift.
 * Write order is Group 7's business, not this map's.
 */
export const PULL_LIST_READERS = {
  patientlist: toPatientDTO,
  patientAttributesList: toPatientAttributesDTO,
  visitlist: toVisitDTO,
  visitAttributeList: toVisitAttributeDTO,
  encounterlist: toEncounterDTO,
  obslist: toObsDTO,
  locationlist: toLocationDTO,
  providerlist: toProviderDTO,
  providerAttributeList: toProviderAttributeListDTO,
} as const;

export type PullListKey = keyof typeof PULL_LIST_READERS;

/**
 * Lists the server sends that we deliberately drop. Group 7 logs any payload
 * key that is neither consumed nor named here, so leaving one out turns into
 * log noise and adding one by mistake turns into silent data loss.
 *
 * The three type lists have no table in this app — every attribute type it
 * writes is a constant in `core/db/constants/`. The two concept lists were in
 * an October 2026 capture with 0 rows and are absent from the 2026-12-02 one
 * entirely; they stay listed so their return is not mistaken for a new table.
 */
export const IGNORED_PULL_LIST_KEYS = [
  'patientAttributeTypeListMaster',
  'visitAttributeTypeList',
  'providerAttributeTypeList',
  'conceptAttributeTypeList',
  'conceptAttributeList',
] as const;
