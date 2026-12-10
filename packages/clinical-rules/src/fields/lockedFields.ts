import type { FieldId } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import { STAGE1_AND_2_FIELDS } from './stage1And2Fields';

/**
 * Fields an admin can't hide through server config, nor any of their options (decided 2026-11-26).
 * Interim: every Stage 1/2 field, until the clinical team names the core ones; then only this list changes.
 */
export const LOCKED_FIELD_IDS: readonly FieldId[] = deepFreeze(STAGE1_AND_2_FIELDS.map((field) => field.id));

const LOCKED: ReadonlySet<string> = new Set(LOCKED_FIELD_IDS);

/** True when config may not hide this field or disable its options. */
export function isLockedField(id: string): boolean {
  return LOCKED.has(id);
}
