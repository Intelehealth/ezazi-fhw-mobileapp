/**
 * The patient half of the push body — OpenMRS's nested shape, not our table.
 *
 * Built, not parsed: these field names are already the wire names, so there is
 * no key map and no reader here. See `personDto.ts` for why.
 *
 * A patient and a person are two separate objects in OpenMRS, and we send both
 * in the same request. The person carries the name, the birthdate and the
 * address; the patient carries only the link to that person and the
 * identifiers. `person` is a bare uuid STRING, not a nested `Person` — the
 * person object itself travels in `PushRequest.persons`.
 *
 * No identifier VALUE is sent. The server mints the identifier and hands it
 * back as `openmrs_id` on the reply's `patientlist`, which is the only place
 * this app ever learns it. An `Identifier` with a value field would look
 * harmless and would be ignored by the server, so it is left out.
 *
 * The sync flag is in no push type. It is stripped by construction.
 */

export interface Patient {
  person: string;
  identifiers: Identifier[];
}

export interface Identifier {
  identifierType: string;
  location: string;
  preferred: boolean;
}
