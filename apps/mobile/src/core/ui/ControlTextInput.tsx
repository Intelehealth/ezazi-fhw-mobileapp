import React, { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { dimens, spacing } from '@/core/config/theme';

import { controlLook } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';

interface ControlTextInputProps
  extends Pick<TextInputProps, 'value' | 'placeholder' | 'keyboardType' | 'maxLength' | 'onSubmitEditing' | 'multiline' | 'numberOfLines' | 'testID'> {
  /** The field's name for screen readers. */
  label: string;
  onChangeText: (text: string) => void;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** Drawn inside the box on the right, e.g. an "+ Add" link. */
  rightSlot?: React.ReactNode;
  onFocus?: () => void;
  /**
   * Box height, for a text box the design draws taller than a field (the End Stage comment box). A multiline box with
   * an explicit height takes exactly it: the default 5-line minimum of the text is then left out (2026-12-11 QA).
   */
  minHeight?: number;
  /** Placeholder colour, when the design's differs from the skin's. */
  placeholderColor?: string;
  /** The text's inset from the box's top and bottom, when the design's differs from the default (End Stage comment box). */
  paddingY?: number;
}

/** A text box in the capture controls' look (Figma "SUPERVISOR / DOCTOR", "ADD MEDICINE" fields). */
export const ControlTextInput: React.FC<ControlTextInputProps> = ({ label, error, disabled, readOnly, rightSlot, onFocus, minHeight, placeholderColor, paddingY, ...input }) => {
  const sizes = useControlSizes();
  const [focused, setFocused] = useState(false);
  const look = controlLook({ disabled, error, focused }, sizes.skin);

  return (
    <View
      style={[
        styles.box,
        {
          minHeight: minHeight ?? sizes.height,
          borderRadius: sizes.radius,
          backgroundColor: look.background,
          borderColor: look.border,
          borderWidth: sizes.borderWidth,
          paddingHorizontal: sizes.padX,
          gap: sizes.iconGap,
        },
      ]}
    >
      <TextInput
        accessibilityLabel={label}
        editable={!disabled && !readOnly}
        onFocus={() => {
          setFocused(true);
          onFocus?.();
        }}
        onBlur={() => setFocused(false)}
        placeholderTextColor={placeholderColor ?? sizes.placeholderColor}
        style={[
          styles.input,
          { fontSize: sizes.text, color: look.text },
          input.multiline && (minHeight === undefined ? styles.multiline : styles.multilineFill),
          paddingY !== undefined && { paddingVertical: paddingY },
        ]}
        {...input}
      />
      {rightSlot}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    paddingVertical: spacing.sm,
    fontFamily: 'Lato_400Regular',
  },
  // Android's 5-line reason / comment boxes: text starts at the top.
  multiline: {
    minHeight: dimens.multilineInputMinHeight,
    textAlignVertical: 'top',
  },
  // A multiline box with an explicit height: the text fills the box from its top, the box sets the height.
  multilineFill: {
    alignSelf: 'stretch',
    textAlignVertical: 'top',
  },
});
