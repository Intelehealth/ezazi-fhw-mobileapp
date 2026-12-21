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
 * `savePushResponse` clears the flags from the server's reply: each parent the
 * reply accepts and the attribute rows it carried; obs wait for the pull. A builder
 * that flips a flag has already lost the rows the server rejected.
 *
 * Two name sets collide here. `Patient`, `Visit`, `Encounter` and
 * `VisitAttribute` are database row types in `core/db/schema` AND push body
 * types in `core/sync/models/push`. The push ones are reached through the
 * `Push.` namespace and never imported bare — a flat `Patient` in this file is
 * always the database row, with `first_name` and `address1` as columns.
 */

/**
 * Reads every unsent row and shapes it into one push request. A NULL column
 * becomes `undefined`, so JSON leaves its key out, as the legacy's Gson does;
 * a column holding '' still sends ''. `locationUuid` is a parameter because it
 * cannot come from the database: Setup writes it to secure storage at login and
 * the caller passes it down. This file knows nothing about storage.
 */
export function buildPushData(locationUuid: string, on: DbHandle): Push.PushRequest {
  const patients: Push.Patient[] = [];
  const persons: Push.Person[] = [];
  const visits: Push.Visit[] = [];
  const encounters: Push.Encounter[] = [];

  // ── patients and their persons ──────────────────────────────────────────
  // One dirty patient produces TWO entries: a person carrying the name, the
  // birthdate and the address, and a patient carrying only the link to it and
  // the identifiers. Sending one without the other leaves the server with half
  // a record.
  for (const row of patientRepo.listDirtyPatients(on)) {
    // No sync filter and no voided filter here — the legacy pushes every
    // attribute a dirty patient has, and the reply acknowledges the patient,
    // not the rows.
    const attributeRows = patientRepo.listAttributes(row.uuid, on);

    persons.push({
      uuid: row.uuid,
      birthdate: row.date_of_birth ?? undefined,
      gender: row.gender ?? undefined,
      names: [
        {
          givenName: row.first_name ?? undefined,
          middleName: row.middle_name ?? undefined,
          familyName: row.last_name ?? undefined,
        },
      ],
      addresses: [
        {
          address1: row.address1 ?? undefined,
          address2: row.address2 ?? undefined,
          cityVillage: row.city_village ?? undefined,
          stateProvince: row.state_province ?? undefined,
          postalCode: row.postal_code ?? undefined,
          country: row.country ?? undefined,
        },
      ],
      // Each attribute goes with our own row uuid, so the pull lands the server's
      // copy on our row instead of beside it (Arpan, 2026-12-09).
      attributes: attributeRows.map((attribute) => ({
        uuid: attribute.uuid,
        attributeType: attribute.person_attribute_type_uuid ?? undefined,
        value: attribute.value ?? undefined,
      })),
    });

    patients.push({
      // A bare uuid string, not a nested person — the person object itself
      // travels in `persons[]`.
      person: row.uuid,
      identifiers: [
        {
          // No identifier VALUE is sent. The server mints it and hands it back
          // as `openmrs_id` on the reply and on the pull.
          identifierType: OPENMRS_IDENTIFIER_TYPE,
          location: locationUuid,
          preferred: true,
        },
      ],
    });
  }

  // ── visits ──────────────────────────────────────────────────────────────
  // `findDirty` attaches the attribute rows through the declared relation, so
  // there is no second lookup per visit. No voided filter: a voided visit must
  // still reach the server.
  for (const row of visitRepo.findDirty(on)) {
    const body: Push.Visit = {
      uuid: row.uuid,
      patient: row.patientuuid ?? undefined,
      // The visit's OWN location, not the parameter. See the note on the
      // encounter below — the asymmetry is deliberate.
      location: row.locationuuid ?? undefined,
      visitType: row.visit_type_uuid ?? undefined,
      startDatetime: row.startdate ?? undefined,
      attributes: row.attributes.map((attribute) => ({
        uuid: attribute.uuid,
        attributeType: attribute.visit_attribute_type_uuid ?? undefined,
        value: attribute.value ?? undefined,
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

    // An EMERGENCY encounter sends no observations, full stop. The encounter
    // itself still goes up; it just carries `obs: []`.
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
      encounterDatetime: row.encounter_time ?? undefined,
      encounterType: row.encounter_type_uuid ?? '',
      // No visit row gives '', the legacy lookup's start value (`VisitsDAO.java:458`).
      patient: visitRepo.findPatientUuidByVisit(visitUuid, on) ?? undefined,
      visit: row.visituuid ?? undefined,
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
          provider: row.provider_uuid ?? undefined,
        },
      ],
      obs: sent.map((obsRow) => ({
        uuid: obsRow.uuid,
        concept: obsRow.conceptuuid ?? '',
        value: obsRow.value ?? '',
        comment: obsRow.comment ?? undefined,
        voided: obsRow.voided,
        // `obsDatetime` on the wire, `created_date` in the column. One
        // spelling, lowercase `t` — settled with the server on 2026-10-12.
        obsDatetime: obsRow.created_date ?? undefined,
      })),
    });
  }

  return { patients, persons, visits, encounters };
}

/**
 * True when there is nothing to send. The cycle then skips only the push call;
 * the rest of the sync still runs. Observations are not checked: they ride
 * inside their encounter and cannot be the only thing present.
 */
export function isEmpty(request: Push.PushRequest): boolean {
  const { patients, persons, visits, encounters } = request;

  return (
    patients.length === 0 &&
    persons.length === 0 &&
    visits.length === 0 &&
    encounters.length === 0
  );
}
