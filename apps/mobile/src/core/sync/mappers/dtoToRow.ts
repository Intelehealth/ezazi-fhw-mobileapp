import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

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

dayjs.extend(customParseFormat);

/**
 * Pull DTO → table row. The `toXxxDTO` readers turn the server's keys into our
 * field names; these turn them into column names for the repository writer, and
 * change one value's shape: date of birth, to `yyyy-MM-dd`. In the legacy this
 * was the `values.put(...)` block inside each DAO insert.
 *
 * What these never do:
 * - set `sync` or `modified_date` — the writers own both;
 * - set a column the DTO does not carry (`imagePath`, `isdownloaded`, `sdw`
 *   and the like are this device's), because the writers write every key they
 *   are handed and would wipe the local value on every pull.
 *
 * A key the server left out clears the column, as in the legacy (Arpan,
 * 2026-12-08): the field is written as `null`, and date of birth as `''`.
 * Not `voided`: NOT NULL, so a missing or `null` one stays `undefined`.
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

/** A `null` voided counts as a missing one: a new row gets 0, a held row keeps its value. */
function voidedOrMissing(voided: number | null | undefined): number | undefined {
  return voided ?? undefined;
}

/**
 * The server's `dateofbirth`, e.g. 'Jul 13, 2001 12:00:00 AM' (all 255 rows of the 2026-12-02
 * captures); full month names read too, as the legacy does. `D`, never `DD`: 43 rows have a
 * one-digit day, and this parser's `DD` takes two digits out of the year.
 */
const WIRE_DATE_OF_BIRTH = ['MMM D, YYYY h:mm:ss A', 'MMMM D, YYYY h:mm:ss A'];

/**
 * The legacy's pull write (PatientsDAO.java:74 → DateAndTimeUtils.java:430-448):
 * 'yyyy-MM-dd', or '' for a missing key, null, or text it cannot read. English, not strict.
 */
function wireDateOfBirthToColumn(value: string | null | undefined): string {
  if (value == null) return '';
  const parsed = dayjs(value, WIRE_DATE_OF_BIRTH, 'en');
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
}

/** `null` when the uuid is missing. */
export const toPatientRow = (dto: PatientDTO): PatientRow | null => {
  if (dto.uuid == null) return null;
  return {
    uuid: dto.uuid,
    openmrs_id: dto.openmrsId ?? null,
    first_name: dto.firstName ?? null,
    middle_name: dto.middleName ?? null,
    last_name: dto.lastName ?? null,
    date_of_birth: wireDateOfBirthToColumn(dto.dateOfBirth),
    phone_number: dto.phoneNumber ?? null,
    address1: dto.address1 ?? null,
    address2: dto.address2 ?? null,
    city_village: dto.cityVillage ?? null,
    state_province: dto.stateProvince ?? null,
    postal_code: dto.postalCode ?? null,
    country: dto.country ?? null,
    // The legacy pull reads these but never stores them (PatientsDAO.java:62-85).
    education_status: null,
    economic_status: null,
    gender: dto.gender ?? null,
    dateCreated: dto.dateCreated ?? null,
    creatoruuid: dto.creatorUuid ?? null,
    dead: numberToText(dto.dead) ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};

/**
 * `null` when the uuid, patient, type or value is missing, or the value is blank.
 * The legacy pull skips a blank value too (`PatientsDAO.java:247-251`, `:265`).
 */
export const toPatientAttributeRow = (dto: PatientAttributesDTO): PatientAttributeRow | null => {
  if (
    dto.uuid == null ||
    dto.patientUuid == null ||
    dto.personAttributeTypeUuid == null ||
    dto.value == null ||
    dto.value.trim() === ''
  ) {
    return null;
  }
  return {
    uuid: dto.uuid,
    patientuuid: dto.patientUuid,
    person_attribute_type_uuid: dto.personAttributeTypeUuid,
    value: dto.value,
  };
};

/** `null` when the location uuid is missing. */
export const toLocationRow = (dto: LocationDTO): LocationRow | null => {
  if (dto.locationUuid == null) return null;
  return {
    locationuuid: dto.locationUuid,
    name: dto.name ?? null,
    retired: dto.retired ?? null,
  };
};

/** `null` when the uuid is missing. */
export const toProviderRow = (dto: ProviderDTO): ProviderRow | null => {
  if (dto.uuid == null) return null;
  return {
    uuid: dto.uuid,
    identifier: dto.identifier ?? null,
    given_name: dto.givenName ?? null,
    middle_name: dto.middleName ?? null,
    family_name: dto.familyName ?? null,
    gender: dto.gender ?? null,
    dateofbirth: dto.dateOfBirth ?? null,
    emailId: dto.emailId ?? null,
    telephoneNumber: dto.telephoneNumber ?? null,
    countryCode: dto.countryCode ?? null,
    role: dto.role ?? null,
    useruuid: dto.userUuid ?? null,
    providerId: dto.providerId ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};

/** `null` when the uuid, the provider or the attribute type is missing. */
export const toProviderAttributeRow = (
  dto: ProviderAttributeListDTO,
): ProviderAttributeRow | null => {
  if (dto.uuid == null || dto.providerUuid == null || dto.attributeTypeUuid == null) return null;
  return {
    uuid: dto.uuid,
    provideruuid: dto.providerUuid,
    attributetypeuuid: dto.attributeTypeUuid,
    value: dto.value ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};

/** `null` when the uuid is missing. */
export const toVisitRow = (dto: VisitDTO): VisitRow | null => {
  if (dto.uuid == null) return null;
  return {
    uuid: dto.uuid,
    patientuuid: dto.patientUuid ?? null,
    visit_type_uuid: dto.visitTypeUuid ?? null,
    startdate: dto.startDate ?? null,
    enddate: dto.endDate ?? null,
    locationuuid: dto.locationUuid ?? null,
    creator: dto.creatorUuid ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};

/** `null` when the uuid, the visit or the attribute type is missing. */
export const toVisitAttributeRow = (dto: VisitAttributeDTO): VisitAttributeRow | null => {
  if (dto.uuid == null || dto.visitUuid == null || dto.visitAttributeTypeUuid == null) return null;
  return {
    uuid: dto.uuid,
    visit_uuid: dto.visitUuid,
    visit_attribute_type_uuid: dto.visitAttributeTypeUuid,
    value: dto.value ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};

/** `null` when the uuid is missing. */
export const toEncounterRow = (dto: EncounterDTO): EncounterRow | null => {
  if (dto.uuid == null) return null;
  return {
    uuid: dto.uuid,
    visituuid: dto.visitUuid ?? null,
    encounter_type_uuid: dto.encounterTypeUuid ?? null,
    encounter_time: dto.encounterTime ?? null,
    provider_uuid: dto.providerUuid ?? null,
    privacynotice_value: dto.privacyNoticeValue ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};

/** `null` when the uuid is missing. */
export const toObsRow = (dto: ObsDTO): ObsRow | null => {
  if (dto.uuid == null) return null;
  return {
    uuid: dto.uuid,
    encounteruuid: dto.encounterUuid ?? null,
    conceptuuid: dto.conceptUuid ?? null,
    value: dto.value ?? null,
    comment: dto.comment ?? null,
    creator: numberToText(dto.creator) ?? null,
    creatoruuid: dto.creatorUuid ?? null,
    obsservermodifieddate: dto.obsServerModifiedDate ?? null,
    created_date: dto.obsDatetime ?? null,
    voided: voidedOrMissing(dto.voided),
  };
};
