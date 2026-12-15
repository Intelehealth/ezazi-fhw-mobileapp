import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { pregnancyDetailsColors } from './pregnancyDetailsColors';

/**
 * One option of a single-choice row: labour onset, ruptured membrane (Figma
 * 1:22741). Unselected: tinted fill, primary icon and text. Selected: primary
 * fill, white icon and text. The border is the same in both.
 */
interface PregnancyDetailsChoiceButtonProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Draws the icon in the colour and size it is given. */
  renderIcon?: (color: string, size: number) => React.ReactNode;
  /** A text glyph in the icon's place: "?" for Unknown. */
  glyph?: string;
  /** Defaults to `label`. */
  accessibilityLabel?: string;
  /** Placement only (flex, margins) — never colors or sizing. */
  style?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsChoiceButton: React.FC<PregnancyDetailsChoiceButtonProps> = ({
  label,
  selected,
  onPress,
  renderIcon,
  glyph,
  accessibilityLabel,
  style,
}) => {
  const { fs, isTablet, scale, cornerRadius } = useResponsive();
  const height = isTablet ? dimens.buttonHeight.tablet : dimens.buttonHeight.phone; // Figma 80
  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone; // Figma 24
  const gap = isTablet ? scale(9) : 9; // Figma 12
  const contentColor = selected ? colors.white : colors.primary;
  const fill = selected ? colors.primary : pregnancyDetailsColors.tintedFill;
  const textStyle = [styles.text, { color: contentColor, fontSize: fs('input') }];

  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: selected }}
      activeOpacity={0.85}
      style={[
        styles.button,
        { height, gap, borderRadius: cornerRadius, backgroundColor: fill },
        style,
      ]}
    >
      {renderIcon?.(contentColor, iconSize)}
      {glyph !== undefined && <Text style={textStyle}>{glyph}</Text>}
      <Text style={textStyle}>{label}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Figma border 1.333 #DED9F0 in both states.
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.333,
    borderColor: colors.borderFigma,
  },

  // Figma Bold 18.
  text: {
    fontWeight: '700',
  },
});
