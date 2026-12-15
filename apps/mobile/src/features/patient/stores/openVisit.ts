import { getDb } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';

/**
 * Her open visit's uuid, or null. Start Visit reads it at the tap, as the legacy
 * does (PatientDetailActivity.java:479-492). The "open" rule is visitRepo's own;
 * this only calls it. It sits in stores/ because a screen may not import core/db.
 */
export function findOpenVisitUuid(patientUuid: string): string | null {
  return visitRepo.findActiveVisitUuid(patientUuid, getDb()); // getDb() here, never at module scope
}
