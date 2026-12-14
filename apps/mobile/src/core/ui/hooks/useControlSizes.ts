import { colors, deliveryUi, dimens, labourCaptureUi, spacing } from '@/core/config/theme';

import { useControlSkin } from '../controlSkin';
import { useResponsive } from './useResponsive';

/**
 * Sizes shared by the capture controls: phone from theme tokens, tablet from the Figma tab
 * frames (251:556). The tablet values were read off screenshots and are provisional.
 *
 * Under the `delivery` skin (Stage 3 form) the same keys carry the Figma "Delivery Details" values (`deliveryUi`,
 * frames 1:10963 / 1:14749 / 1:15032); `delivery`-only keys are the extra ones below.
 */
export function useControlSizes() {
  const { isTablet, fs, fromFigma, fromFigmaExact, cornerRadius } = useResponsive();
  const skin = useControlSkin();

  if (skin === 'delivery') {
    const d = deliveryUi;
    return {
      skin,
      isTablet,
      height: isTablet ? fromFigma(d.fieldHeight) : d.phone.fieldHeight,
      minWidth: isTablet ? fromFigma(d.chipMinWidth) : dimens.controlMinWidth,
      gap: isTablet ? fromFigma(d.chipGap) : spacing.sm,
      radius: isTablet ? fromFigma(d.fieldRadius) : cornerRadius,
      icon: isTablet ? fromFigma(d.fieldIcon) : dimens.headerNavIcon,
      stepperIcon: isTablet ? fromFigma(d.fieldIcon) : dimens.headerNavIcon, // the minus / plus glyph (no stepper in Stage 3)
      // Type sizes are not snapped to a whole dp: Figma 18 is 13.5 dp on the 8.7" tablet, and rounding it up to 14 made
      // captions, fields and list rows about 4% larger than the design.
      text: isTablet ? fromFigmaExact(d.fieldText) : fs('controlText'),
      label: isTablet ? fromFigmaExact(d.caption) : fs('controlLabel'),
      tab: isTablet ? fromFigmaExact(d.tab) : fs('tabLabel'),
      borderWidth: isTablet ? fromFigmaExact(d.fieldBorder) : 1,
      padX: isTablet ? fromFigma(d.fieldPadX) : spacing.md,
      iconGap: isTablet ? fromFigma(d.fieldIconGap) : spacing.sm,
      searchGap: isTablet ? fromFigma(d.searchIconGap) : spacing.sm,
      chipText: isTablet ? fromFigmaExact(d.chipText) : fs('controlText'),
      chipHeight: isTablet ? fromFigma(d.fieldHeight) : d.phone.chipHeight,
      captionTracking: isTablet ? fromFigmaExact(d.captionTracking) : 0.5,
      // Never under the 48 dp touch minimum (the 8.7" tablet scales the Figma 54 down to 41); the 11" tablet keeps 54.
      rowHeight: isTablet ? Math.max(dimens.minTouchTarget, fromFigma(d.listRowHeight)) : d.phone.fieldHeight,
      placeholderColor: colors.deliveryFieldPlaceholder,
      iconColor: colors.deliveryFieldPlaceholder,
      chevronColor: colors.deliveryChevron,
    };
  }

  // 2026-12-11 QA: under the `labour` skin (Stage 1 / 2 capture) the tablet takes Figma "Record 8 / 14 / 24"
  // (`labourCaptureUi`); everything not listed there, and the phone, stays the default look.
  const labour = skin === 'labour' && isTablet;
  const L = labourCaptureUi;
  const icon = isTablet ? fromFigma(28) : dimens.headerNavIcon;
  return {
    skin,
    isTablet,
    height: labour ? fromFigma(L.fieldHeight) : isTablet ? fromFigma(72) : dimens.controlHeight,
    minWidth: isTablet ? fromFigma(150) : dimens.controlMinWidth,
    gap: isTablet ? fromFigma(8) : spacing.sm,
    radius: cornerRadius,
    icon,
    stepperIcon: labour ? fromFigma(L.stepperIcon) : icon,
    text: labour ? fromFigmaExact(L.fieldText) : isTablet ? fromFigma(20) : fs('controlText'),
    label: labour ? fromFigmaExact(L.caption) : isTablet ? fromFigma(16) : fs('controlLabel'),
    tab: isTablet ? fromFigma(15) : fs('tabLabel'),
    borderWidth: labour ? fromFigmaExact(L.fieldBorder) : 1,
    padX: spacing.md,
    iconGap: spacing.sm,
    searchGap: spacing.sm,
    chipText: isTablet ? fromFigma(20) : fs('controlText'),
    chipHeight: labour ? fromFigma(L.fieldHeight) : isTablet ? fromFigma(72) : dimens.controlHeight,
    captionTracking: labour ? fromFigmaExact(L.captionTracking) : 0.5,
    rowHeight: isTablet ? fromFigma(72) : dimens.controlHeight,
    placeholderColor: colors.placeholder,
    iconColor: colors.icon,
    chevronColor: colors.icon,
  };
}
