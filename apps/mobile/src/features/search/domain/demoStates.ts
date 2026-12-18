import { i18n } from '@/core/i18n';
import { joinParts } from '@/core/utils/joinParts';

import type { ObservationPillKind, PatientListItem } from './searchPatient.types';

/**
 * DEMO ONLY — made-up row states, picked from each uuid. Delete this file and
 * pass the real lists through to remove it.
 */

const PILLS: readonly ObservationPillKind[] = ['due', 'missed', 'next'];
const TIMES = ['9:00 AM', '11:30 AM', '2:30 PM', '4:00 PM'] as const;

/** A stable number from the uuid, so a patient keeps the same demo state. */
function hashOf(uuid: string): number {
  let h = 0;
  for (const ch of uuid) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

function withBed(item: PatientListItem, h: number): PatientListItem {
  const bed = i18n.t('patientSearch.meta.bed', { bed: 1 + (h % 12) });
  return { ...item, meta: joinParts([item.meta, bed], ' · ') };
}

function stageLine(): string {
  return i18n.t('patientSearch.status.stageWithPhase', {
    stage: 1,
    phase: i18n.t('patientSearch.status.activeLabour'),
  });
}

/** All Patients: a bed, and the stage line or "Registered Previous Delivery". No pill. */
export function demoAll(all: PatientListItem[]): PatientListItem[] {
  return all.map((item) => {
    const h = hashOf(item.uuid);
    // Same bit as the Ongoing pick, so a patient reads the same on both tabs.
    const statusLine =
      h % 2 === 0 ? stageLine() : i18n.t('patientSearch.status.registeredPreviousDelivery');
    return { ...withBed(item, h), statusLine };
  });
}

/** Ongoing: about half of ALL patients, each with a pill, a due time, a bed and the stage line. */
export function demoOngoing(
  _ongoing: PatientListItem[],
  all: PatientListItem[],
): PatientListItem[] {
  return all
    .filter((item) => hashOf(item.uuid) % 2 === 0)
    .map((item) => {
      const h = hashOf(item.uuid);
      return {
        ...withBed(item, h),
        statusLine: stageLine(),
        pill: PILLS[(h >>> 1) % PILLS.length],
        dueLine: i18n.t('patientSearch.dueAt', { time: TIMES[(h >>> 6) % TIMES.length] }),
      };
    });
}
