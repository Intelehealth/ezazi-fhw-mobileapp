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
 * that reason and no other. Sending it as null closes the visit on the server,
 * so a builder that fills every field "for completeness" ends every open visit
 * the device knows about. Leave the key off until the visit really ends.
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
 * A VISIT attribute. It HAS a uuid, unlike the person `Attribute` in
 * `personDto.ts`, which the server keys by (person, type) instead.
 *
 * That one difference is the whole reason these are two types. The old module
 * shared one type between them and sent every visit attribute without its
 * uuid. Do not merge them.
 */
export interface VisitAttribute {
  uuid: string;
  attributeType: string;
  value: string;
}
