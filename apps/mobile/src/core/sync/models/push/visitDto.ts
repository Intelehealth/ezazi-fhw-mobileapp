/**
 * The visit half of the push body — OpenMRS's nested shape, not our table.
 *
 * Built, not parsed: these field names are already the wire names, so there is
 * no key map and no reader here. See `personDto.ts` for why.
 *
 * `patient`, `location` and `visitType` are bare uuid strings, the same way
 * `Patient.person` is. Nothing nests inside a visit except its attributes.
 *
 * `stopDatetime` is OMITTED ENTIRELY while a visit is open. It is optional for
 * that reason and no other: an open visit does not carry a null end date, it
 * carries no key at all. What the server would do with an explicit null has
 * never been tested here, so do not find out by sending one. Leave the key off
 * until the visit really ends.
 *
 * `Visit` has NO voided field, unlike `Encounter` and `Ob`. Voiding a visit is
 * server-only, so there is nothing for this app to send. Do not add one.
 *
 * The sync flag is in no push type. It is stripped by construction.
 */

export interface Visit {
  uuid: string;
  patient: string;
  location: string;
  visitType: string;
  startDatetime: string;
  stopDatetime?: string;
  attributes: VisitAttribute[];
}

/**
 * A VISIT attribute, sent with its own row uuid. Kept apart from the person
 * `Attribute` in `personDto.ts`: the old module shared one type between them
 * and sent every visit attribute without its uuid.
 */
export interface VisitAttribute {
  uuid: string;
  attributeType: string;
  value: string;
}
