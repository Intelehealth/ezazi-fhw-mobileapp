import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * The checkbox on an End Shift card. Figma 172:4964. A picture only, not a
 * button: the whole card is the button. Empty, it is a plain box (Figma has no
 * path for it); ticked, it is the `checkboxChecked` icon at the same size.
 */
export interface PickCheckboxProps {
  checked: boolean;
}

export const PickCheckbox: React.FC<PickCheckboxProps> = ({ checked }) => {
  const { isTablet, scale } = useResponsive();

  const size = isTablet ? scale(dimens.shiftCheckbox.tablet) : dimens.shiftCheckbox.phone;

  if (checked) {
    return (
      <View testID={SHIFT_TEST_IDS.pickCheckbox.checked}>
        <AppIcon name="checkboxChecked" size={size} color={colors.primary} />
      </View>
    );
  }

  const borderWidth = isTablet
    ? scale(dimens.shiftCheckboxBorder.tablet)
    : dimens.shiftCheckboxBorder.phone;
  const borderRadius = isTablet
    ? scale(dimens.shiftCheckboxRadius.tablet)
    : dimens.shiftCheckboxRadius.phone;

  return (
    <View
      testID={SHIFT_TEST_IDS.pickCheckbox.empty}
      style={[styles.empty, { width: size, height: size, borderWidth, borderRadius }]}
    />
  );
};

const styles = StyleSheet.create({
  empty: {
    backgroundColor: colors.white,
    borderColor: colors.checkboxBorder,
  },
});
