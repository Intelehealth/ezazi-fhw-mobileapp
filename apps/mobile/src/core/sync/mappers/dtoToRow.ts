import type { EncounterRow } from '@/core/db/repositories/encounter';
import type { LocationRow } from '@/core/db/repositories/location';
import type { ObsRow } from '@/core/db/repositories/obs';
import type { PatientAttributeRow, PatientRow } from '@/core/db/repositories/patient';
import type { ProviderRow } from '@/core/db/repositories/provider';
import type { ProviderAttributeRow } from '@/core/db/repositories/providerAttribute';
import type { VisitRow } from '@/core/db/repositories/visit';
import type { VisitAttributeRow } from '@/core/db/repositories/visitAttribute';
import type { EncounterDTO } from '@/core/sync/models/pull/encounterDto';
import type { LocationDTO } from '@/core/sync/models/pull/locationDto';
import type { ObsDTO } from '@/core/sync/models/pull/obsDto';
import type { PatientAttributesDTO } from '@/core/sync/models/pull/patientAttributesDto';
import type { PatientDTO } from '@/core/sync/models/pull/patientDto';
import type { ProviderAttributeListDTO } from '@/core/sync/models/pull/providerAttributeListDto';
import type { ProviderDTO } from '@/core/sync/models/pull/providerDto';
import type { VisitAttributeDTO } from '@/core/sync/models/pull/visitAttributeDto';
import type { VisitDTO } from '@/core/sync/models/pull/visitDto';

/**
 * Pull DTO → table row. The `toXxxDTO` readers turn the server's keys into our
 * field names; these turn our field names into column names, ready for the
 * repository writer. In the legacy this was the `values.put(...)` block inside
 * each DAO insert.
 *
 * What these never do:
 * - set `sync` or `modified_date` — the writers own both;
 * - set a column the DTO does not carry (`imagePath`, `isdownloaded`, `sdw`
 *   and the like are this device's), because the writers write every key they
 *   are handed and would wipe the local value on every pull;
 * - turn a missing field into `null`. A field the server did not send stays
 *   `undefined`, which Drizzle leaves out of an update, so the column keeps
 *   what it had. `null` would wipe it. The one exception is `value` on the
 *   provider and visit attribute rows, whose types do not allow `undefined`.
 *
 * Pure: no database, no clock, no logging.
 */

/**
 * A number on the wire, a TEXT column in the table. `null` stays `null`
 * (`String(null)` would be `"null"`) and `undefined` stays `undefined`.
 */
function numberToText(n: number | null | undefined): string | null | undefined {
  if (n === null || n === undefined) return n;
  return String(n);
}

export const toPatientRow = (dto: PatientDTO): PatientRow => ({
  uuid: dto.uuid,
  openmrs_id: dto.openmrsId,
  first_name: dto.firstName,
  middle_name: dto.middleName,
  last_name: dto.lastName,
  date_of_birth: dto.dateOfBirth,
  phone_number: dto.phoneNumber,
  address1: dto.address1,
  address2: dto.address2,
  city_village: dto.cityVillage,
  state_province: dto.stateProvince,
  postal_code: dto.postalCode,
  country: dto.country,
  education_status: dto.educationStatus,
  economic_status: dto.economicStatus,
  gender: dto.gender,
  dateCreated: dto.dateCreated,
  creatoruuid: dto.creatorUuid,
  dead: numberToText(dto.dead),
  voided: dto.voided,
});

/** `null` when the patient, the type or the value is missing — the row could never be read back. */
export const toPatientAttributeRow = (dto: PatientAttributesDTO): PatientAttributeRow | null => {
  if (dto.patientUuid == null || dto.personAttributeTypeUuid == null || dto.value == null) {
    return null;
  }
  return {
    uuid: dto.uuid,
    patientuuid: dto.patientUuid,
    person_attribute_type_uuid: dto.personAttributeTypeUuid,
    value: dto.value,
  };
};

export const toLocationRow = (dto: LocationDTO): LocationRow => ({
  locationuuid: dto.locationUuid,
  name: dto.name,
  retired: dto.retired,
});

export const toProviderRow = (dto: ProviderDTO): ProviderRow => ({
  uuid: dto.uuid,
  identifier: dto.identifier,
  given_name: dto.givenName,
  middle_name: dto.middleName,
  family_name: dto.familyName,
  gender: dto.gender,
  dateofbirth: dto.dateOfBirth,
  emailId: dto.emailId,
  telephoneNumber: dto.telephoneNumber,
  countryCode: dto.countryCode,
  role: dto.role,
  useruuid: dto.userUuid,
  providerId: dto.providerId,
  voided: dto.voided,
});

/** `null` when the provider or the attribute type is missing. */
export const toProviderAttributeRow = (
  dto: ProviderAttributeListDTO,
): ProviderAttributeRow | null => {
  if (dto.providerUuid == null || dto.attributeTypeUuid == null) return null;
  return {
    uuid: dto.uuid,
    provideruuid: dto.providerUuid,
    attributetypeuuid: dto.attributeTypeUuid,
    value: dto.value ?? null,
    voided: dto.voided,
  };
};

export const toVisitRow = (dto: VisitDTO): VisitRow => ({
  uuid: dto.uuid,
  patientuuid: dto.patientUuid,
  visit_type_uuid: dto.visitTypeUuid,
  startdate: dto.startDate,
  enddate: dto.endDate,
  locationuuid: dto.locationUuid,
  creator: dto.creatorUuid,
  voided: dto.voided,
});

/** `null` when the visit or the attribute type is missing. */
export const toVisitAttributeRow = (dto: VisitAttributeDTO): VisitAttributeRow | null => {
  if (dto.visitUuid == null || dto.visitAttributeTypeUuid == null) return null;
  return {
    uuid: dto.uuid,
    visit_uuid: dto.visitUuid,
    visit_attribute_type_uuid: dto.visitAttributeTypeUuid,
    value: dto.value ?? null,
    voided: dto.voided,
  };
};

export const toEncounterRow = (dto: EncounterDTO): EncounterRow => ({
  uuid: dto.uuid,
  visituuid: dto.visitUuid,
  encounter_type_uuid: dto.encounterTypeUuid,
  encounter_time: dto.encounterTime,
  provider_uuid: dto.providerUuid,
  privacynotice_value: dto.privacyNoticeValue,
  voided: dto.voided,
});

export const toObsRow = (dto: ObsDTO): ObsRow => ({
  uuid: dto.uuid,
  encounteruuid: dto.encounterUuid,
  conceptuuid: dto.conceptUuid,
  value: dto.value,
  comment: dto.comment,
  creator: numberToText(dto.creator),
  creatoruuid: dto.creatorUuid,
  obsservermodifieddate: dto.obsServerModifiedDate,
  created_date: dto.obsDatetime,
  voided: dto.voided,
});
