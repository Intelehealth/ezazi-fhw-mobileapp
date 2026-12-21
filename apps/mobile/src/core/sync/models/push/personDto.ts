/**
 * The person half of the push body — OpenMRS's nested shape, not our table.
 *
 * These types are BUILT, not parsed. We fill them in and hand them to axios,
 * so the field names here are already the names that go on the wire. There is
 * nothing to rename: no key map, no `renameKeys`, no `toXxxDTO` reader. That
 * is the opposite of the pull files in `models/pull/`, and it is deliberate —
 * do not copy their mapper pattern over.
 *
 * `tbl_patient` is flat: `first_name`, `address1`, one row per patient. A
 * person here is nested: names, addresses and attributes hang off it as lists.
 * Building that nesting is the push builder's job (Group 5), not this file's.
 *
 * The sync flag appears in NO push type, here or in any sibling file. Rows are
 * selected because they are dirty and marked clean from the reply, so the flag
 * never travels. Do not add one after comparing this to a database row.
 *
 * `Person`, `Name`, `Address` and `Attribute` keep their legacy names with no
 * prefix. See the barrel in `index.ts` for how consumers keep them apart from
 * the row types of the same name in `core/db/schema`.
 */

export interface Person {
  uuid: string;
  birthdate?: string;
  gender?: string;
  names: Name[];
  addresses: Address[];
  attributes: Attribute[];
}

export interface Name {
  givenName?: string;
  middleName?: string;
  familyName?: string;
}

export interface Address {
  address1?: string;
  address2?: string;
  cityVillage?: string;
  stateProvince?: string;
  postalCode?: string;
  country?: string;
}

/**
 * A PERSON attribute. It goes with our own row uuid, so the pull lands the
 * server's copy on our row instead of beside it: the server keeps the uuid we
 * send (Arpan, 2026-12-09). Same keys as `VisitAttribute` in `visitDto.ts`.
 */
export interface Attribute {
  uuid: string;
  attributeType?: string;
  value?: string;
}
