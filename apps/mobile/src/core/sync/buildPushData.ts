import { ENCOUNTER_EMERGENCY } from '@/core/db/constants/encounter';
import { PROVIDER_ENCOUNTER_ROLE } from '@/core/db/constants/provider';
import { OPENMRS_IDENTIFIER_TYPE } from '@/core/db/constants/wire';
import { encounterRepo, obsRepo, patientRepo, visitRepo } from '@/core/db/repositories';
import type { DbHandle } from '@/core/db/tx';
import type * as Push from '@/core/sync/models/push';

/**
 * The push body builder — the legacy's `PatientsFrameJson.frameJson()`.
 *
 * It READS. It writes nothing, marks nothing clean and opens no transaction.
 * Clearing the sync flag happens in Group 8, from the server's reply, because
 * only the reply knows which rows the server actually took. A builder that
 * flips a flag has already lost the rows the server rejected.
 *
 * Two name sets collide here. `Patient`, `Visit`, `Encounter` and
 * `VisitAttribute` are database row types in `core/db/schema` AND push body
 * types in `core/sync/models/push`. The push ones are reached through the
 * `Push.` namespace and never imported bare — a flat `Patient` in this file is
 * always the database row, with `first_name` and `address1` as columns.
 */

/**
 * The request, plus a record of which children rode with which parent.
 *
 * **Why the maps exist.** The server's reply names patients, visits and
 * encounters. It never names their children. Without a note of which
 * observations went up inside which encounter, an accepted encounter's
 * observations stay dirty and are pushed again on every cycle, for ever. The
 * legacy has exactly this bug. Both maps are keyed by the PARENT uuid and hold
 * the child uuids that travelled with it.
 */
export interface BuiltPushData {
  request: Push.PushRequest;
  /** encounter uuid → the obs uuids sent inside it. Empty list ≠ absent key. */
  obsByEncounter: Map<string, string[]>;
  /** patient uuid → the patient-attribute uuids sent inside its person. */
  attributesByPatient: Map<string, string[]>;
}

/**
 * Reads every unsent row and shapes it into one push request.
 *
 * `locationUuid` is a parameter because it is the one value that cannot come
 * from the database — Setup writes it to secure storage at login and the
 * caller passes it down. This file knows nothing about storage.
 */
export function buildPushData(locationUuid: string, on: DbHandle): BuiltPushData {
  const patients: Push.Patient[] = [];
  const persons: Push.Person[] = [];
  const visits: Push.Visit[] = [];
  const encounters: Push.Encounter[] = [];

  const obsByEncounter = new Map<string, string[]>();
  const attributesByPatient = new Map<string, string[]>();

  // ── patients and their persons ──────────────────────────────────────────
  // One dirty patient produces TWO entries: a person carrying the name, the
  // birthdate and the address, and a patient carrying only the link to it and
  // the identifiers. Sending one without the other leaves the server with half
  // a record.
  for (const row of patientRepo.listDirtyPatients(on)) {
    // No sync filter and no voided filter here — the legacy pushes every
    // attribute a dirty patient has, and the reply acknowledges the patient,
    // not the rows. All of them travelled, so all of them are recorded.
    const attributeRows = patientRepo.listAttributes(row.uuid, on);

    persons.push({
      uuid: row.uuid,
      birthdate: row.date_of_birth ?? '',
      gender: row.gender ?? '',
      names: [
        {
          givenName: row.first_name ?? '',
          middleName: row.middle_name ?? '',
          familyName: row.last_name ?? '',
        },
      ],
      addresses: [
        {
          address1: row.address1 ?? '',
          address2: row.address2 ?? '',
          cityVillage: row.city_village ?? '',
          stateProvince: row.state_province ?? '',
          postalCode: row.postal_code ?? '',
          country: row.country ?? '',
        },
      ],
      // The person attribute has NO uuid: the server keys it by (person,
      // type). The VISIT attribute below does carry one. Do not merge them.
      attributes: attributeRows.map((attribute) => ({
        attributeType: attribute.person_attribute_type_uuid ?? '',
        value: attribute.value ?? '',
      })),
    });

    patients.push({
      // A bare uuid string, not a nested person — the person object itself
      // travels in `persons[]`.
      person: row.uuid,
      identifiers: [
        {
          // No identifier VALUE is sent. The server mints it and hands it back
          // as `openmrs_id` on the reply, which is the only place this app
          // ever learns it.
          identifierType: OPENMRS_IDENTIFIER_TYPE,
          location: locationUuid,
          preferred: true,
        },
      ],
    });

    attributesByPatient.set(
      row.uuid,
      attributeRows.map((attribute) => attribute.uuid),
    );
  }

  // ── visits ──────────────────────────────────────────────────────────────
  // `findDirty` attaches the attribute rows through the declared relation, so
  // there is no second lookup per visit. No voided filter: a voided visit must
  // still reach the server.
  for (const row of visitRepo.findDirty(on)) {
    const body: Push.Visit = {
      uuid: row.uuid,
      patient: row.patientuuid ?? '',
      // The visit's OWN location, not the parameter. See the note on the
      // encounter below — the asymmetry is deliberate.
      location: row.locationuuid ?? '',
      visitType: row.visit_type_uuid ?? '',
      startDatetime: row.startdate ?? '',
      // The visit attribute DOES carry a uuid, unlike the person attribute.
      attributes: row.attributes.map((attribute) => ({
        uuid: attribute.uuid,
        attributeType: attribute.visit_attribute_type_uuid ?? '',
        value: attribute.value ?? '',
      })),
    };

    // An open visit carries NO stopDatetime key at all — not an explicit null.
    // What the server does with a null has never been tested here.
    if (row.enddate) body.stopDatetime = row.enddate;

    visits.push(body);
  }

  // ── encounters and their observations ───────────────────────────────────
  // `findUnsynced` already drops typeless encounters, which the server cannot
  // accept. The legacy walked this list recursively and once truncated it at
  // the first unpushable row; a plain loop cannot.
  for (const row of encounterRepo.findUnsynced(on)) {
    const visitUuid = row.visituuid ?? '';
    const isEmergency = row.encounter_type_uuid === ENCOUNTER_EMERGENCY;

    // An EMERGENCY encounter sends no observations. It still gets a map entry,
    // an EMPTY one, so that acknowledging it clears nothing rather than
    // clearing rows the server never saw.
    const obsRows = isEmergency ? [] : obsRepo.listUnsyncedByEncounter(row.uuid, on);

    // Children are read through their parent, never swept table-wide. An
    // observation under a clean encounter is unreachable from here on purpose
    // — that is why the write path marks the parent dirty too.
    const sent = obsRows.filter(
      // An empty-string value IS pushed: a user clearing a field has to reach
      // the server. Only null is dropped. The legacy's `isEmpty()` check sits
      // commented out next to this line for the same reason.
      (obsRow) => obsRow.value !== null,
    );

    encounters.push({
      uuid: row.uuid,
      encounterDatetime: row.encounter_time ?? '',
      encounterType: row.encounter_type_uuid ?? '',
      patient: visitRepo.findPatientUuidByVisit(visitUuid, on) ?? '',
      visit: visitUuid,
      // Straight through from the column, which is an INTEGER 0/1, because the
      // wire carries a number here.
      voided: row.voided,
      // The session location, while the visit above sends its own. This looks
      // like an inconsistency and is not. Do not normalise it.
      location: locationUuid,
      // Always exactly one entry, and the provider is the ENCOUNTER's own —
      // not whoever is logged in now. The legacy's session-provider line is
      // commented out directly above the one it kept.
      encounterProviders: [
        {
          encounterRole: PROVIDER_ENCOUNTER_ROLE,
          provider: row.provider_uuid ?? '',
        },
      ],
      obs: sent.map((obsRow) => ({
        uuid: obsRow.uuid,
        concept: obsRow.conceptuuid ?? '',
        value: obsRow.value ?? '',
        comment: obsRow.comment ?? '',
        voided: obsRow.voided,
        // `obsDatetime` on the wire, `created_date` in the column. One
        // spelling, lowercase `t` — settled with the server on 2026-10-12.
        obsDatetime: obsRow.created_date ?? '',
      })),
    });

    obsByEncounter.set(
      row.uuid,
      sent.map((obsRow) => obsRow.uuid),
    );
  }

  return {
    request: { patients, persons, visits, encounters },
    obsByEncounter,
    attributesByPatient,
  };
}

/**
 * True when there is nothing to send.
 *
 * Group 10 uses this to skip the network call entirely rather than put four
 * empty lists over a metered connection. Observations are not checked: they
 * ride inside their encounter and cannot be the only thing present.
 */
export function isEmpty(data: BuiltPushData): boolean {
  const { patients, persons, visits, encounters } = data.request;

  return (
    patients.length === 0 &&
    persons.length === 0 &&
    visits.length === 0 &&
    encounters.length === 0
  );
}
