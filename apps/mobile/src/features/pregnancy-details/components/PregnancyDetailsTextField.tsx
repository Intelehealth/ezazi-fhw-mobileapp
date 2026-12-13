import React, { forwardRef } from 'react';
import { StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { pregnancyDetailsColors } from './pregnancyDetailsColors';
import { PregnancyDetailsFieldLabel } from './PregnancyDetailsFieldLabel';

/**
 * The Pregnancy Details text box: label, white box, error under it. A copy of
 * registration's RegistrationTextField (eslint keeps features apart) with the
 * "(optional)" label and the Figma padding. The a11y name is the label.
 */
interface PregnancyDetailsTextFieldProps extends TextInputProps {
  /** Title case, as the string table stores it; also the a11y name. */
  label: string;
  optional?: boolean;
  error?: string;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  /** Placement only (margins), never colours or sizes. */
  containerStyle?: StyleProp<ViewStyle>;
  /** Worked out, never typed (EDD): tinted fill, takes no touches. */
  readOnly?: boolean;
}

/** Figma 18 (box padding) and 8 (icon to text), ÷ 1.3333. */
const BOX_PADDING = 13.5;
const SLOT_GAP = 6;

export const PregnancyDetailsTextField = forwardRef<TextInput, PregnancyDetailsTextFieldProps>(
  (
    {
      label,
      optional,
      error,
      leftSlot,
      rightSlot,
      containerStyle,
      readOnly = false,
      accessibilityLabel,
      ...inputProps
    },
    ref,
  ) => {
    const { fs, cornerRadius, isTablet, scale } = useResponsive();
    const box = {
      borderRadius: cornerRadius,
      paddingHorizontal: isTablet ? scale(BOX_PADDING) : BOX_PADDING,
    };
    const slotGap = isTablet ? scale(SLOT_GAP) : SLOT_GAP;

    return (
      <View style={containerStyle}>
        <PregnancyDetailsFieldLabel label={label} optional={optional} />

        <View
          pointerEvents={readOnly ? 'none' : undefined}
          style={[
            styles.inputRow,
            box,
            readOnly && styles.inputRowReadOnly,
            !!error && styles.inputRowError,
          ]}
        >
          {leftSlot != null && <View style={{ marginRight: slotGap }}>{leftSlot}</View>}
          <TextInput
            ref={ref}
            style={[styles.input, { fontSize: fs('input') }]}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={accessibilityLabel ?? label}
            {...inputProps}
            editable={readOnly ? false : inputProps.editable}
          />
          {rightSlot}
        </View>

        {!!error && <Text style={[styles.errorText, { fontSize: fs('error') }]}>{error}</Text>}
      </View>
    );
  },
);

PregnancyDetailsTextField.displayName = 'PregnancyDetailsTextField';

const styles = StyleSheet.create({
  // Figma: white, #DED9F0 border, radius 16, 80 tall. Height is registration's flat 60.
  inputRow: {
    height: dimens.inputHeight,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.registrationFieldBorder,
    flexDirection: 'row',
    alignItems: 'center',
  },

  inputRowError: {
    borderColor: colors.error,
  },

  // Figma: the one tinted box, so it reads as worked out, not typed.
  inputRowReadOnly: {
    backgroundColor: pregnancyDetailsColors.tintedFill,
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

  errorText: {
    color: colors.error,
    marginTop: 4,
  },
});
