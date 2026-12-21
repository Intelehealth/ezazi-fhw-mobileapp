/**
 * The encounter half of the push body — OpenMRS's nested shape, not our table.
 *
 * Built, not parsed: these field names are already the wire names, so there is
 * no key map and no reader here. See `personDto.ts` for why.
 *
 * `patient`, `visit`, `location` and `encounterType` are bare uuid strings.
 * The observations nest inside the encounter, which is how a dirty obs reaches
 * the server at all — nothing sends an obs on its own.
 *
 * `Ob` is singular on purpose. It is the legacy class name, kept so a search
 * across the old module and this one finds the same thing. It is not a typo,
 * and it is not the `Obs` row type in `core/db/schema`.
 *
 * `Ob` has NO creatoruuid. The Java class declares the field but never sets
 * it, so Gson leaves it out of every request the server has ever accepted.
 * Adding it back would send a key the server has not been tested against.
 *
 * `voided` is on both `Encounter` and `Ob`, and on neither `Visit` nor
 * `Person`. The builder sends back the value each row holds; only the server
 * voids a row, never this device (Arpan, 2026-12-11).
 *
 * `voided` is a number, 0 or 1, not a boolean. The column it comes from is an
 * INTEGER and the wire carries 0/1, so the builder passes the row's value
 * straight through. `Identifier.preferred` next door IS a boolean, because
 * that one is a constant the builder writes, not a column it reads.
 *
 * The sync flag is in no push type. It is stripped by construction.
 */

export interface Encounter {
  uuid: string;
  encounterDatetime?: string;
  encounterType: string;
  patient?: string;
  visit?: string;
  voided: number;
  location: string;
  encounterProviders: EncounterProvider[];
  obs: Ob[];
}

export interface EncounterProvider {
  encounterRole: string;
  provider?: string;
}

export interface Ob {
  uuid: string;
  concept: string;
  value: string;
  comment?: string;
  voided: number;
  obsDatetime?: string;
}
