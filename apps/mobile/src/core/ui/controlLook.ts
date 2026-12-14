import { colors } from '@/core/config/theme';

import type { ControlSkin } from './controlSkin';

/** One option of a choice control. A selected `alert` option takes the alert look. */
export interface ChoiceOption {
  value: string;
  label: string;
  alert?: boolean;
}

/** What a capture control is showing. Each look below wins over the ones after it. */
export interface ControlState {
  disabled?: boolean;
  error?: boolean; // required and missing, or out of range
  alert?: boolean; // a selected or entered value the clinical rules flag
  selected?: boolean;
  focused?: boolean;
  readOnly?: boolean; // shown as it is, but cannot be changed (a submitted card); no effect on the look
}

export interface ControlLook {
  background: string;
  border: string;
  text: string;
}

/**
 * The colours of a capture control in its state (Figma 251:556; error: "Record 24/25"). Alert is
 * provisional until a frame shows it (decided 2026-10-26).
 */
export function controlLook(state: ControlState, skin: ControlSkin = 'default'): ControlLook {
  if (state.disabled) {
    return { background: colors.controlDisabledBg, border: colors.borderFigma, text: colors.textDisabled };
  }
  if (state.error) return { background: colors.white, border: colors.controlErrorBorder, text: colors.primaryTextFigma };
  if (state.alert) {
    return { background: colors.controlAlertBg, border: colors.controlAlertBorder, text: colors.controlAlertText };
  }
  if (state.selected && skin === 'delivery') {
    return { background: colors.deliveryChipSelectedBg, border: colors.deliveryChipSelectedBorder, text: colors.deliveryChipSelectedText };
  }
  if (state.selected) {
    return { background: colors.controlSelectedBg, border: colors.controlSelectedBorder, text: colors.controlSelectedText };
  }
  if (state.focused && skin === 'delivery') {
    return { background: colors.white, border: colors.deliveryChipSelectedBorder, text: colors.primaryTextFigma };
  }
  if (state.focused) return { background: colors.white, border: colors.controlSelectedBorder, text: colors.primaryTextFigma };
  return { background: colors.white, border: colors.borderFigma, text: colors.primaryTextFigma };
}
