import React from 'react';
import { Keyboard, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { colors, dialogUi, skeuomorphicShadow, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

import { controlLook, type ControlState } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';
import { Text } from './Text';

interface ChoiceButtonProps {
  label: string;
  state: ControlState;
  onPress: () => void;
  /** Placement only (flex, width) — never colours or sizing. */
  style?: StyleProp<ViewStyle>;
  /** QA locator. */
  testID?: string;
  /**
   * The End Stage dialogs' option on the tablet (Figma 1:13619): 80 tall, radius 16, 24 SemiBold text, a picked one on
   * the pale indigo fill (pink for the red one). `danger` is the red Maternal Mortality option. Phone callers leave it out.
   */
  dialog?: 'option' | 'danger';
}

/** One option button of SegmentedChoice and NumberChips, in the look of its state. */
export const ChoiceButton: React.FC<ChoiceButtonProps> = ({ label, state, onPress, style, testID, dialog }) => {
  const sizes = useControlSizes();
  const { fromFigma, fromFigmaExact } = useResponsive();
  const look = controlLook(state, sizes.skin);
  const delivery = sizes.skin === 'delivery';
  const danger = dialog === 'danger';
  const dialogLook = dialog
    ? {
        minHeight: fromFigma(dialogUi.optionHeight),
        borderRadius: fromFigma(dialogUi.optionRadius),
        // 2026-12-11 QA: Figma's 16 side inset scales with the frame (12 dp at 600), so the long labels fit on one line.
        paddingHorizontal: fromFigma(dialogUi.optionPadX),
        backgroundColor: state.selected ? (danger ? colors.dialogMortalityBg : colors.dialogOptionSelectedBg) : colors.white, // 1:13856: a picked Maternal Mortality is pink
        borderColor: danger ? colors.alertFigma : state.selected ? colors.deliveryChipSelectedBorder : colors.borderFigma,
        boxShadow: skeuomorphicShadow.slice(0, 1),
      }
    : null;

  return (
    <Pressable
      accessibilityRole="radio"
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={{ selected: !!state.selected, disabled: !!state.disabled || !!state.readOnly }}
      disabled={state.disabled || state.readOnly}
      onPress={() => {
        Keyboard.dismiss(); // a pick ends typing in the stepper above it
        onPress();
      }}
      style={[
        styles.button,
        {
          minHeight: delivery ? sizes.chipHeight : sizes.height,
          borderRadius: sizes.radius,
          backgroundColor: look.background,
          borderColor: look.border,
        },
        sizes.skin === 'labour' && { borderWidth: sizes.borderWidth }, // Figma Record 8 chip: 1.333 (2026-12-11)
        dialogLook,
        style,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: look.text, fontSize: sizes.chipText },
          delivery && styles.labelDelivery,
          dialog && styles.labelDelivery,
          dialog && { fontSize: fromFigmaExact(dialogUi.optionText), color: danger ? colors.alertFigma : colors.primaryTextFigma },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  label: {
    fontWeight: '500',
    textAlign: 'center',
  },
  // Figma: Lato SemiBold. Only Regular and Bold are bundled, so Text draws it in Bold (the closer weight).
  labelDelivery: {
    fontWeight: '600',
  },
});
