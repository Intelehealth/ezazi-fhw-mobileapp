import React from 'react';
import { StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { MAX_TEXT_SCALE } from '@/core/ui/Text';
import { AppIcon } from '@/core/ui/icons';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * The End Shift search box: the Home search box's look (same Figma box), with a
 * real text field in place of the hint. NO placeholder: Figma shows none.
 */
interface ShiftSearchFieldProps extends TextInputProps {
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const ShiftSearchField: React.FC<ShiftSearchFieldProps> = ({ containerStyle, ...inputProps }) => {
  const { isTablet, scale, fs } = useResponsive();

  const minHeight = isTablet ? scale(dimens.homeSearchHeight.tablet) : dimens.homeSearchHeight.phone;
  const radius = isTablet ? scale(dimens.homeSearchRadius.tablet) : dimens.homeSearchRadius.phone;
  const iconSize = isTablet ? scale(dimens.homeSearchIcon.tablet) : dimens.homeSearchIcon.phone;
  const padX = isTablet ? scale(dimens.homeSearchPadX.tablet) : dimens.homeSearchPadX.phone;
  const iconGap = isTablet
    ? scale(dimens.homeSearchIconGap.tablet)
    : dimens.homeSearchIconGap.phone;

  return (
    <View
      testID={SHIFT_TEST_IDS.searchField.box}
      style={[styles.box, { minHeight, borderRadius: radius, paddingHorizontal: padX }, containerStyle]}
    >
      <AppIcon name="magnifier" size={iconSize} color={colors.primaryTextFigma} />

      {/* A TextInput does not go through core/ui/Text, so it names the Lato face itself. */}
      <TextInput
        maxFontSizeMultiplier={MAX_TEXT_SCALE}
        testID={SHIFT_TEST_IDS.searchField.input}
        style={[styles.input, { marginLeft: iconGap, fontSize: fs('homeSearchPlaceholder') }]}
        returnKeyType="search"
        autoCorrect={false}
        {...inputProps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // minHeight, never height: the text follows the system font size.
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
  },

  // Fills the box's height, so most of the box focuses the field; Android needs telling to keep one line centred.
  input: {
    flex: 1,
    alignSelf: 'stretch',
    textAlignVertical: 'center',
    color: colors.primaryTextFigma,
    padding: 0,
    fontFamily: 'Lato_400Regular',
  },
});
