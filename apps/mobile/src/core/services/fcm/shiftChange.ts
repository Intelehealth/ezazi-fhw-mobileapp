import type { RemoteMessage } from './fcmNative';

/** One shifted patient, from the push's three comma-joined lists. */
export interface ShiftedPatient {
  name: string;
  openMrsId: string;
  visitUuid: string;
}

/** A SHIFT_CHANGE push's data, as the legacy ShiftChangeData reads it. */
export interface ShiftChange {
  toHwUserUuid: string; // the receiving nurse's USER uuid
  assignorNurse: string; // the nurse who shifted them, first letter upper-cased
  patients: ShiftedPatient[];
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** Reads the shift data (pure). Rows only when the three lists have the same length, else none (legacy). */
export function readShiftChange(data: RemoteMessage['data']): ShiftChange {
  const fields: Record<string, unknown> = data ?? {};
  const nurse = text(fields.assignorNurse);
  const names = text(fields.patients).split(',');
  const visits = text(fields.visitIds).split(',');
  const ids = text(fields.openMrsIds).split(',');
  const equal = names.length === visits.length && visits.length === ids.length;
  return {
    toHwUserUuid: text(fields.toHwUserUuid),
    assignorNurse: nurse.charAt(0).toUpperCase() + nurse.slice(1),
    patients: equal ? names.map((name, i) => ({ name, openMrsId: ids[i], visitUuid: visits[i] })) : [],
  };
}
