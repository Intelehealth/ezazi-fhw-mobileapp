import React from 'react';
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { MAX_TEXT_SCALE } from '@/core/ui/Text';
import { AppIcon } from '@/core/ui/icons';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The search box on a tab: a magnifier and a bare input, NO placeholder (Figma
 * shows none). Not a RegistrationTextField variant (that always draws a label),
 * but it copies that field's inputRow sizes so the two boxes match on screen.
 */
interface SearchFieldProps extends TextInputProps {
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const SearchField: React.FC<SearchFieldProps> = ({ containerStyle, ...inputProps }) => {
  const { fs, isTablet, scale, cornerRadius } = useResponsive();

  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;

  return (
    <View style={[styles.inputRow, { borderRadius: cornerRadius }, containerStyle]}>
      <AppIcon name="search" size={iconSize} color={colors.icon} />

      <TextInput
        maxFontSizeMultiplier={MAX_TEXT_SCALE}
        style={[styles.input, { fontSize: fs('input') }]}
        returnKeyType="search"
        autoCorrect={false}
        {...inputProps}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // RegistrationTextField's inputRow (:101-109) plus its leftSlot gap (:125-127).
  inputRow: {
    height: dimens.inputHeight,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  // RegistrationTextField's input (:129-144). The whole row is the touch
  // target, and Android needs telling to keep one line centred in it.
  input: {
    flex: 1,
    alignSelf: 'stretch',
    textAlignVertical: 'center',
    color: colors.primaryTextFigma,
    padding: 0,
    fontFamily: 'Lato_400Regular',
  },
});
