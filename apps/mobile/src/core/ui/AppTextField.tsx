import React, { forwardRef } from 'react';
import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { colors, dimens, spacing } from '@/core/config/theme';
import { MAX_TEXT_SCALE, Text } from './Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * THE app text field — label + 56dp input row + left-aligned error text
 * (Figma). Do not re-declare label/inputRow/errorText styles in screens;
 * compose this component instead.
 *
 * leftSlot/rightSlot render inside the input row (field icon, eye toggle,
 * chevron, …) so variants like PasswordField stay decoupled from this base.
 *
 * forwardRef → parents can call .focus() for "next" field navigation.
 */

interface AppTextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const AppTextField = forwardRef<TextInput, AppTextFieldProps>(
  ({ label, error, leftSlot, rightSlot, containerStyle, ...inputProps }, ref) => {
    const { fs, cornerRadius } = useResponsive();

    return (
      <View style={containerStyle}>
        {!!label && (
          <Text style={[styles.label, { fontSize: fs('label') }]}>{label}</Text>
        )}

        <View
          style={[
            styles.inputRow,
            { borderRadius: cornerRadius },
            !!error && styles.inputRowError,
          ]}
        >
          {leftSlot != null && <View style={styles.leftSlot}>{leftSlot}</View>}
          <TextInput
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            ref={ref}
            style={[styles.input, { fontSize: fs('input') }]}
            placeholderTextColor={colors.placeholder}
            {...inputProps}
          />
          {rightSlot}
        </View>

        {!!error && (
          <Text style={[styles.errorText, { fontSize: fs('error') }]}>
            {error}
          </Text>
        )}
      </View>
    );
  },
);

AppTextField.displayName = 'AppTextField';

const styles = StyleSheet.create({
  // LabelStyle — font_black_0, input_label_size, medium
  label: {
    color: colors.textPrimary,
    fontWeight: '500',
    marginBottom: dimens.labelGap,
  },

  // colorLoginInputBg background, input_height, input_box_corner_radius
  inputRow: {
    height: dimens.inputHeight,
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    paddingHorizontal: dimens.inputHPad,
    flexDirection: 'row',
    alignItems: 'center',
  },

  inputRowError: {
    borderColor: colors.error,
  },

  leftSlot: {
    marginRight: dimens.inputSlotGap,
  },

  input: {
    flex:       1,
    color:      colors.textPrimary,
    padding:    0,
    fontFamily: 'Lato_400Regular',
  },

  // Figma — error sits left-aligned under the field
  errorText: {
    color: colors.error,
    marginTop: spacing.xs,
  },
});
