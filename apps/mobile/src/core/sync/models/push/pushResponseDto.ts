/**
 * The push reply, exactly as it arrives.
 *
 * This is the one file in `models/push/` that is PARSED rather than built, so
 * it is the one that carries the server's own casing. It still gets no key map.
 * These are plain types with no runtime part, and a key map for the single
 * snake_case field would be the only executable code in seven files — a
 * `renameKeys` call here would make every consumer import a mapper to read four
 * lists. `openmrs_id` stays spelled the way the server spells it.
 *
 * **Mind the casing.** `personList` is the only camelCase key, and that is the
 * server's doing, not a typo. `patientlist`, `visitlist` and `encounterlist`
 * are all lowercase. Do not regularise one of them: a wrong key compiles and
 * then reads `undefined` on a device months later.
 *
 * `personList` is read and ignored. Persons have no sync flag of their own in
 * this app; a person is marked clean when its patient is.
 *
 * `openmrs_id` on `patientlist` is the identifier the server mints. It is the
 * only place this app ever learns it, because the push deliberately sends no
 * identifier value — see `patientDto.ts`.
 *
 * **The flag key is `sync`.** One spelling. No fallback to `syncd`, no branch
 * for the string `"true"`. Both of those were in the old module and both read
 * the wrong field on a server that had already settled on `sync`.
 *
 * **`voided` is 0 or 1, never a boolean** — the same spelling the pull uses.
 * Only the server voids a record (this app never does); there are no hard deletes.
 * So this is the field that tells a live record from a deleted one, and having
 * it here means a record voided while the push was in flight is known about now
 * rather than at the next pull. The legacy declares it on `encounterlist` only,
 * and declares `dead` on `patientlist` instead. It is optional on every list
 * here because no real reply has been captured to measure which ones carry it —
 * and `undefined` is not 0, so test for 1.
 */

/** Which row the server is reporting on, whether it took, and whether it is deleted. */
export interface UuidSyncStatus {
  uuid: string;
  sync?: boolean;
  voided?: number;
}

export interface PushResponse {
  status: string;
  data: PushResponseData;
}

export interface PushResponseData {
  personList?: UuidSyncStatus[];
  patientlist?: (UuidSyncStatus & { openmrs_id?: string })[];
  visitlist?: UuidSyncStatus[];
  encounterlist?: UuidSyncStatus[];
}
