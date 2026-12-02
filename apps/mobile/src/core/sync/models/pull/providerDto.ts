import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `providerlist` — one row of the pull's provider list.
 *
 * Four identifier spaces on one row, all distinct and none interchangeable:
 * `uuid` (the provider), `userUuid` (the OpenMRS user behind it), `providerId`
 * (OpenMRS's numeric row id, carried as a string) and `identifier` (the
 * human-facing one).
 *
 * The casing here is the messiest in the pull and it is the server's, not a
 * style: `given_name` and `family_name` are snake, `dateofbirth` is all
 * lowercase, and `emailId`, `telephoneNumber`, `countryCode` and `providerId`
 * are already camelCase. `tbl_provider` copies every one of those spellings,
 * so the row mapper renames less here than anywhere else.
 *
 * `imagePath` on `tbl_provider` is device-local and never sent, which is why
 * it is absent below.
 *
 * `providerlist` was empty in the pull captured 2026-12-02, so this list comes
 * from the legacy DTO and the plan. `voided` is required on the same rule as
 * the other lists — the server owns it and the column is `NOT NULL DEFAULT 0`
 * — but unlike `PatientDTO` and `VisitDTO` that has NOT been seen in a payload.
 * Check it against a non-empty `providerlist` before trusting it.
 */
export interface ProviderDTO {
  uuid: string;
  identifier?: string | null;
  givenName?: string | null;
  middleName?: string | null;
  familyName?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
  emailId?: string | null;
  telephoneNumber?: string | null;
  countryCode?: string | null;
  role?: string | null;
  userUuid?: string | null;
  providerId?: string | null;
  voided: number;
}

/** Our field on the left, the server's key on the right. */
const PROVIDER_KEYS: KeyMap<ProviderDTO> = {
  uuid: 'uuid',
  identifier: 'identifier',
  givenName: 'given_name',
  middleName: 'middle_name',
  familyName: 'family_name',
  gender: 'gender',
  dateOfBirth: 'dateofbirth',
  emailId: 'emailId',
  telephoneNumber: 'telephoneNumber',
  countryCode: 'countryCode',
  role: 'role',
  userUuid: 'useruuid',
  providerId: 'providerId',
  voided: 'voided',
};

/** Reads one `providerlist` row into a `ProviderDTO`. */
export const toProviderDTO = (row: Record<string, unknown>): ProviderDTO =>
  renameKeys(row, PROVIDER_KEYS);
