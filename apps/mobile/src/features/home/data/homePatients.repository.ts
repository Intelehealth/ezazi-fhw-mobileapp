import { OBS_BED_NUMBER } from '@/core/db/constants/obs';
import { VISIT_RISK } from '@/core/db/constants/visit';
import { encounterRepo, obsRepo, patientRepo, visitAttributeRepo } from '@/core/db/repositories';
import type { Visit } from '@/core/db/schema';
import type { DbHandle } from '@/core/db/tx';
import { i18n } from '@/core/i18n';
import { ageFrom } from '@/core/utils/age';
import { joinParts } from '@/core/utils/joinParts';

import { riskScore, sortByUrgency, urgencyLevel, type RiskCutOffs } from '../domain/urgency';

/**
 * The read seam for Home's patient cards: the visits this nurse holds go in, one card per
 * visit comes out, most urgent first. Synchronous; the live part is stores/useHomePatients.ts.
 */

/** One card on Home. `id` is the visit uuid: a tap opens that visit's Timeline. */
export interface HomePatientRow {
  id: string;
  name: string;
  openmrsId?: string; // "ID-…", as the profile screens show it
  age?: number;
  bedNumber: string;
}

// What Pregnancy Details stores for a blank bed, and what the legacy card shows when the
// visit has no bed at all (ActivePatientAdapter.java:42-45).
const NO_BED = 'NA';

/**
 * One card per visit, in the legacy's order (../domain/urgency.ts). `cutOffs` are the risk
 * numbers in use, from the caller (the data layer never reads config itself). A visit whose
 * patient is not in the patient table, or is voided, is left out, as Search's Ongoing tab
 * leaves it out, so the two lists hold the same visits.
 */
export function readHomePatients(
  visits: readonly Visit[],
  cutOffs: RiskCutOffs,
  on: DbHandle,
): HomePatientRow[] {
  const rows = visits.flatMap((visit) => {
    const patient =
      visit.patientuuid === null ? null : patientRepo.findByUuid(visit.patientuuid, on);
    if (patient === null) return [];

    // The latest card: the newest encounter that is not Admission or Visit Complete (an SOS
    // card counts), as the legacy's latestEncounterId (PatientQueryBuilder.java:100-102).
    const timeline = encounterRepo.findTimelineByVisit(visit.uuid, on);
    const latestCard = timeline[timeline.length - 1];
    // A missed marker counts as filled: the legacy's checkObsExistsOrNot (ObsDAO.java:673).
    const latestCardEmpty = latestCard !== undefined && !obsRepo.hasDataObs(latestCard.uuid, on);
    const risk = riskScore(visitAttributeRepo.findValue(visit.uuid, VISIT_RISK, on));

    const bed = obsRepo.getAdmissionValues(visit.uuid, on)[OBS_BED_NUMBER];
    // The same age the Search cards and the profile show.
    const age = ageFrom(patient.date_of_birth ?? '');

    return [
      {
        level: urgencyLevel(risk, latestCardEmpty, cutOffs),
        card: {
          id: visit.uuid,
          // First and last name, as the legacy card (ActivePatientAdapter.java:126).
          name: joinParts([patient.first_name, patient.last_name], ' '),
          openmrsId: patient.openmrs_id
            ? i18n.t('patientDetail.patientId', { id: patient.openmrs_id })
            : undefined,
          age: age === '' ? undefined : Number(age),
          bedNumber: bed !== undefined && bed.trim() !== '' ? bed : NO_BED,
        },
      },
    ];
  });

  return sortByUrgency(rows).map(({ card }) => card);
}
