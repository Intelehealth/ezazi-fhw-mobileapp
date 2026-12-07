import { patientRepo, imageRepo } from '@/core/db/repositories';
import type { PatientInput } from '@/core/db/repositories/patient';
import { transact, type DbHandle } from '@/core/db/tx';
import { newUuid } from '@/core/db/uuid';

/**
 * The one local write that creates a patient: the row, its attributes and its
 * profile-image record, in ONE transaction.
 *
 * Tripwire 10's parent-before-child rule, in its create form. `createPatient`
 * already writes the row SYNC_DIRTY, so unlike `patientAttributeWrites` this
 * needs no separate `markDirty` — the parent is born needing send, and the
 * push collects its attributes through it.
 *
 * ORDER IS LOAD-BEARING, and not only by convention. The legacy inserted the
 * attribute rows BEFORE the patient row they point at (`PatientsDAO` :126 then
 * :128), which is harmless today only because no foreign keys exist and
 * `PRAGMA foreign_keys` is off — turning FK enforcement on would make every
 * registration fail on the first attribute insert. Parent first, here.
 */

/**
 * An attribute to write, typed by uuid.
 *
 * It carried a NAME until 2026-12-03, resolved inside the transaction against
 * `tbl_patient_attribute_master`. That table is going: the four type uuids this
 * app writes are constants in `core/db/constants/patient.ts`, so the caller
 * states the type directly and there is no lookup left to miss.
 */
export interface AttributeInput {
  /** A type uuid from `constants/patient.ts`, never a name. */
  typeUuid: string;
  value: string;
}

export interface CreatePatientInput {
  patientUuid: string;
  patient: PatientInput;
  attributes: AttributeInput[];
  /**
   * The photo this save brings in: where it now lives, and the time this save
   * brought it in. Null when the save brings no new photo. See
   * RegistrationSnapshot.photo.
   */
  photo: { path: string; savedAt: string } | null;
}

export function createPatientWithAttributes(input: CreatePatientInput, on?: DbHandle): void {
  // The callback is deliberately synchronous — `transact` rejects an async one
  // at compile time, because a promise would commit before its work ran.
  transact((tx) => {
    patientRepo.createPatient(input.patientUuid, input.patient, tx);

    // No lookup, so no skip branch. The old code logged and dropped the row
    // when a name missed, which could only happen because the master table had
    // not been pulled yet — a failure mode that a constant cannot have.
    const rows = input.attributes.map((attribute) => ({
      uuid: newUuid(),
      patientuuid: input.patientUuid,
      person_attribute_type_uuid: attribute.typeUuid,
      value: attribute.value,
    }));

    if (rows.length > 0) {
      patientRepo.upsertPatientAttributes(rows, tx);
    }

    // `updatePatientPhoto` deliberately does NOT mark the row dirty, which is
    // why the path rides on the row through `patient.patient_photo` and the
    // record goes here. Both land inside the same transaction as the row.
    if (input.photo !== null) {
      imageRepo.upsertProfileImage(
        {
          patientUuid: input.patientUuid,
          imagePath: input.photo.path,
          savedAt: input.photo.savedAt,
        },
        tx,
      );
    }
  }, on);
}
