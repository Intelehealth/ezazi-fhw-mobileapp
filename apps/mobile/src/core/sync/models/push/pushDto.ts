/**
 * The push request, exactly as it goes out.
 *
 * Four lists, one per OpenMRS resource. This mirrors how `models/pull/pullDto.ts`
 * holds the pull envelope, but it is the opposite direction: the pull envelope
 * is parsed and its rows are unmapped, while this one is BUILT and its rows are
 * already in the server's own names. Nothing here needs a reader.
 *
 * A patient and its person go up as two entries in two lists — `patients[]`
 * holds the identifiers, `persons[]` holds the name, birthdate and address, and
 * the patient points at the person by uuid. Sending one without the other
 * leaves the server with half a record.
 *
 * The four lists are always present, even when empty. Group 5 exports an
 * `isEmpty()` helper so the cycle can skip the call altogether rather than send
 * four empty lists over a metered connection.
 *
 * The sync flag is in no push type. It is stripped by construction.
 */

import type { Encounter } from './encounterDto';
import type { Person } from './personDto';
import type { Patient } from './patientDto';
import type { Visit } from './visitDto';

export interface PushRequest {
  patients: Patient[];
  persons: Person[];
  visits: Visit[];
  encounters: Encounter[];
}
