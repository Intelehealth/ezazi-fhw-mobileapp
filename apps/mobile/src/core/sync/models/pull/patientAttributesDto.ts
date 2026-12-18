import { renameKeys } from '../../mappers/renameKeys';
import type { KeyMap } from '../../mappers/renameKeys';

/**
 * `patientAttributesList` — one row of the pull's patient attribute list.
 *
 * Four fields and no `voided`. That is measured, not assumed: in a pull
 * captured against the test server on 2026-12-02 every one of the 33 rows on
 * this list carried exactly `uuid`, `value`, `person_attribute_type_uuid` and
 * `patientuuid` — while `patientlist`, `visitlist` and `visitAttributeList` all
 * carried `voided` on every row. So `tbl_patient_attribute.voided` keeps its
 * `DEFAULT 0` on a pulled row; there is nothing from the server to take.
 *
 * This list sends no `syncd` either. `locationlist` is the other list we read that omits both.
 *
 * The legacy's `PatientAttributesDTO` agrees on these four fields, but that is
 * not what settled it. Its `PatientDTO` and `VisitDTO` both leave `voided` out
 * too, and the server demonstrably does send it on those — that omission is the
 * un-void bug. The legacy records what the old app read, not what arrives.
 *
 * Re-check against a payload if this list ever turns up with more keys.
 */
export interface PatientAttributesDTO {
  uuid: string;
  patientUuid?: string | null;
  personAttributeTypeUuid?: string | null;
  value?: string | null;
}

/** Our field on the left, the server's key on the right. */
const PATIENT_ATTRIBUTE_KEYS: KeyMap<PatientAttributesDTO> = {
  uuid: 'uuid',
  patientUuid: 'patientuuid',
  personAttributeTypeUuid: 'person_attribute_type_uuid',
  value: 'value',
};

/** Reads one `patientAttributesList` row into a `PatientAttributesDTO`. */
export const toPatientAttributesDTO = (row: Record<string, unknown>): PatientAttributesDTO =>
  renameKeys(row, PATIENT_ATTRIBUTE_KEYS);
