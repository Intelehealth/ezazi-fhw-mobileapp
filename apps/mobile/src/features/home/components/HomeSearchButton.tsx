import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text, useShrinkToFit } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { HOME_TEST_IDS } from '../testIds';

/**
 * The search box at the top of Home. Figma 1:23472.
 *
 * It only looks like a text field: it is a button, so no keyboard ever opens on
 * Home. The tap belongs to the screen, which sends the user to Search Patient.
 * With no handler it is drawn exactly the same, but cannot be pressed.
 */

export interface HomeSearchButtonProps {
  onPress?: () => void;
}

export const HomeSearchButton: React.FC<HomeSearchButtonProps> = ({ onPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs } = useResponsive();

  const minHeight = isTablet ? scale(dimens.homeSearchHeight.tablet) : dimens.homeSearchHeight.phone;
  const radius = isTablet ? scale(dimens.homeSearchRadius.tablet) : dimens.homeSearchRadius.phone;
  const iconSize = isTablet ? scale(dimens.homeSearchIcon.tablet) : dimens.homeSearchIcon.phone;
  const padX = isTablet ? scale(dimens.homeSearchPadX.tablet) : dimens.homeSearchPadX.phone;
  const iconGap = isTablet
    ? scale(dimens.homeSearchIconGap.tablet)
    : dimens.homeSearchIconGap.phone;

  const placeholder = t('home.searchPlaceholder');
  const fontSize = fs('homeSearchPlaceholder');
  const lineHeight = isTablet
    ? scale(dimens.homeSearchPlaceholderLineHeight.tablet)
    : dimens.homeSearchPlaceholderLineHeight.phone;
  const shrink = useShrinkToFit();

  // No handler means nothing to press, so the box reads as disabled.
  const isDisabled = !onPress;

  return (
    <TouchableOpacity
      testID={HOME_TEST_IDS.searchButton.box}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={placeholder}
      accessibilityState={{ disabled: isDisabled }}
      style={[styles.box, { minHeight, borderRadius: radius, paddingHorizontal: padX }]}
    >
      <AppIcon name="magnifier" size={iconSize} color={colors.primaryTextFigma} />
      {/* One line; the box grows only in height, so at large text the hint shrinks to fit. */}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={shrink}
        style={[styles.placeholder, { marginLeft: iconGap, fontSize, lineHeight }]}
      >
        {placeholder}
      </Text>
    </TouchableOpacity>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // minHeight, never height: the text follows the system font size.
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
  },

  placeholder: {
    flex: 1,
    color: colors.placeholder,
  },
});
