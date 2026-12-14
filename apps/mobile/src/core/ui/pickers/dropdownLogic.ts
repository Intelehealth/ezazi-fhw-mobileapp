/** Selection rules of SearchableDropdown. Pure, so the order and exclusivity rules are tested without a screen. */
import type { ChoiceOption } from '../controlLook';

// Case-insensitive "contains", as Android's AutoCompleteTextView filter and PickerField.
export function filterOptions(options: readonly ChoiceOption[], query: string): readonly ChoiceOption[] {
  const typed = query.trim();
  if (typed === '') return options;
  const needle = typed.toUpperCase();
  return options.filter((option) => option.label.toUpperCase().includes(needle));
}

/**
 * Picking in a multi-select. A value already picked is removed; a new one is appended, so the list keeps click order
 * (Android joins in selection order). `exclusiveValue` ("None") replaces everything and is replaced by any other pick.
 */
export function toggleMulti(current: readonly string[], picked: string, exclusiveValue?: string): string[] {
  if (current.includes(picked)) return current.filter((value) => value !== picked);
  if (exclusiveValue !== undefined && picked === exclusiveValue) return [picked];
  const rest = exclusiveValue === undefined ? current : current.filter((value) => value !== exclusiveValue);
  return [...rest, picked];
}

export function removeValue(current: readonly string[], value: string): string[] {
  return current.filter((item) => item !== value);
}

/** Where the list card goes: under the field when it fits, else above it; its height never exceeds what is free. */
export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface CardPlacement {
  top: number;
  maxHeight: number;
}
/**
 * `bottomInset` is the system / tablet taskbar under the app window; the caller reads it outside the Modal (a Modal
 * reports 0 there). The bottom is held back by the larger of the keyboard and that inset, so the last row never
 * sits under the taskbar.
 */
export function placeCard(
  anchor: Anchor,
  windowHeight: number,
  keyboardHeight: number,
  gap: number,
  wanted: number,
  minimum: number,
  bottomInset = 0,
): CardPlacement {
  const below = windowHeight - Math.max(keyboardHeight, bottomInset) - (anchor.y + anchor.height) - gap;
  const above = anchor.y - gap;
  // Below when the whole card fits there; otherwise the side with more room (a card squeezed to its
  // minimum rows below the field is worse than a full card above it — device-tested 2026-12-10).
  if (below >= wanted || (below >= minimum && below >= above)) {
    return { top: anchor.y + anchor.height + gap, maxHeight: Math.min(wanted, below) };
  }
  const height = Math.min(wanted, Math.max(above, 0));
  return { top: anchor.y - gap - height, maxHeight: height };
}
