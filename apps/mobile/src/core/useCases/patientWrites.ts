import { patientRepo, imageRepo } from '@/core/db/repositories';
import type {
  PatientAttributeRow,
  PatientInput,
  PatientUpdate,
} from '@/core/db/repositories/patient';
import { VOIDED_NO } from '@/core/db/syncFlags';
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

export interface UpdatePatientInput {
  patientUuid: string;
  /**
   * The columns the two registration forms own, and nothing else. Never
   * openmrs_id or creatoruuid (the server's and the original author's), never
   * dateCreated, and never the columns a pull fills — sdw, occupation,
   * economic_status, education_status, caste. Pass a fresh object literal: the
   * Pick rejects those keys only on a literal, not on a spread.
   *
   * updatePatient also stamps gender 'F', dead '0', modified_date and sync on
   * every update, as the legacy edit did.
   */
  patient: Pick<
    PatientUpdate,
    | 'first_name'
    | 'middle_name'
    | 'last_name'
    | 'date_of_birth'
    | 'phone_number'
    | 'address1'
    | 'address2'
    | 'city_village'
    | 'state_province'
    | 'postal_code'
    | 'country'
    | 'patient_photo'
  >;
  /** Written from E5. */
  attributes: AttributeInput[];
  /** The photo this save brings in, or null. See CreatePatientInput.photo. Written from E6. */
  photo: CreatePatientInput['photo'];
}

/** The one local write that edits a registered patient, in ONE transaction. */
export function updatePatientWithAttributes(input: UpdatePatientInput, on?: DbHandle): void {
  // Synchronous for the same reason as the create: `transact` rejects an async
  // callback.
  transact((tx) => {
    // A pull may have voided the patient since the edit opened. updatePatient
    // would then match nothing, and the child writes would make orphans.
    if (patientRepo.findByUuid(input.patientUuid, tx) === null) {
      throw new Error('[patientWrites] update of a patient that does not exist');
    }

    // Marks the row SYNC_DIRTY itself, which is what lets the push collect the
    // children (tripwire 10). Not updatePatientPhoto: it does not mark the row
    // dirty.
    patientRepo.updatePatient(input.patientUuid, input.patient, tx);

    // Live rows only, and maybe more than one per type. listAttributes hands
    // back voided rows too, and after a pull a type can have two live rows: the
    // push sends no attribute uuid, so the server mints its own and the pull
    // lands that copy beside ours.
    const liveByType = new Map<string, string[]>();
    for (const row of patientRepo.listAttributes(input.patientUuid, tx)) {
      if (row.voided !== VOIDED_NO || row.person_attribute_type_uuid === null) continue;
      const uuids = liveByType.get(row.person_attribute_type_uuid) ?? [];
      uuids.push(row.uuid);
      liveByType.set(row.person_attribute_type_uuid, uuids);
    }

    // Not setPatientAttribute: it takes the first row of a type with no voided
    // filter, so it can write into a voided row.
    const rows: PatientAttributeRow[] = [];
    for (const attribute of input.attributes) {
      const existing = liveByType.get(attribute.typeUuid) ?? [];

      if (existing.length > 0) {
        // Every live row of the type, each under its own uuid, so the read and
        // the push agree whichever row they take.
        for (const uuid of existing) {
          rows.push({
            uuid,
            patientuuid: input.patientUuid,
            person_attribute_type_uuid: attribute.typeUuid,
            value: attribute.value,
          });
        }
      } else if (attribute.value !== '') {
        rows.push({
          uuid: newUuid(),
          patientuuid: input.patientUuid,
          person_attribute_type_uuid: attribute.typeUuid,
          value: attribute.value,
        });
      }
      // No live row and a blank value: there is nothing to clear, so no row.
    }

    if (rows.length > 0) {
      patientRepo.upsertPatientAttributes(rows, tx);
    }

    // Last, so the order is the create path's: row, attributes, image. Only
    // when this save brings a new photo; otherwise the record stays as it is.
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
