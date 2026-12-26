import React from 'react';
import { StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { MAX_TEXT_SCALE } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { MagnifierIcon } from './icons/MagnifierIcon';

/**
 * A search box: the brand magnifier and a bare input with a placeholder, no
 * label. A copy of search's SearchField (eslint keeps features apart) with the
 * Figma's placeholder and icon. The a11y name falls back to the placeholder.
 */
interface PregnancyDetailsSearchFieldProps extends TextInputProps {
  /** Placement only (margins), never colours or sizes. */
  containerStyle?: StyleProp<ViewStyle>;
}

/** Figma 18 (box padding) and 12 (icon to text), ÷ 1.3333. */
const BOX_PADDING = 13.5;
const ICON_GAP = 9;

export const PregnancyDetailsSearchField: React.FC<PregnancyDetailsSearchFieldProps> = ({
  containerStyle,
  accessibilityLabel,
  placeholder,
  ...inputProps
}) => {
  const { fs, cornerRadius, isTablet, scale } = useResponsive();
  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;
  const box = {
    borderRadius: cornerRadius,
    paddingHorizontal: isTablet ? scale(BOX_PADDING) : BOX_PADDING,
    gap: isTablet ? scale(ICON_GAP) : ICON_GAP,
  };

  return (
    <View style={[styles.inputRow, box, containerStyle]}>
      <MagnifierIcon size={iconSize} color={colors.primary} />

      <TextInput
        maxFontSizeMultiplier={MAX_TEXT_SCALE}
        style={[styles.input, { fontSize: fs('input') }]}
        returnKeyType="search"
        autoCorrect={false}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        accessibilityLabel={accessibilityLabel ?? placeholder}
        {...inputProps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // PregnancyDetailsTextField's box: flat 60, white, #DED9F0 border.
  inputRow: {
    height: dimens.inputHeight,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Stretched so the whole box takes the tap; Android needs telling to centre the line.
  input: {
    flex: 1,
    alignSelf: 'stretch',
    textAlignVertical: 'center',
    color: colors.primaryTextFigma,
    padding: 0,
    fontFamily: 'Lato_400Regular',
  },
});
