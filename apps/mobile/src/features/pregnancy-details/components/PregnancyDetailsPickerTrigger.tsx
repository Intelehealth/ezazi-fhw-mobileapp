import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { PregnancyDetailsFieldLabel } from './PregnancyDetailsFieldLabel';

/**
 * A box you tap to pick a value (date, time, doctor): label, left icon, the value
 * or the placeholder, an optional right slot, the error under it. It draws the
 * text field's box; the caller opens its own picker.
 */
interface PregnancyDetailsPickerTriggerProps {
  /** Title case; also the button's a11y name. */
  label: string;
  optional?: boolean;
  /** The text to show; '' shows the placeholder. */
  value: string;
  placeholder: string;
  leftIcon: React.ReactNode;
  /** Figma 8 ÷ 1.3333 by default; the search icon's 12 is 9. */
  iconGap?: number;
  rightSlot?: React.ReactNode;
  error?: string;
  onPress: () => void;
  /** Placement only (margins), never colours or sizes. */
  containerStyle?: StyleProp<ViewStyle>;
}

/** PregnancyDetailsTextField's padding and icon gap: Figma 18 and 8, ÷ 1.3333. */
const BOX_PADDING = 13.5;
const SLOT_GAP = 6;

export const PregnancyDetailsPickerTrigger: React.FC<PregnancyDetailsPickerTriggerProps> = ({
  label,
  optional,
  value,
  placeholder,
  leftIcon,
  iconGap = SLOT_GAP,
  rightSlot,
  error,
  onPress,
  containerStyle,
}) => {
  const { fs, cornerRadius, isTablet, scale } = useResponsive();
  const box = {
    borderRadius: cornerRadius,
    paddingHorizontal: isTablet ? scale(BOX_PADDING) : BOX_PADDING,
  };
  const slotGap = isTablet ? scale(iconGap) : iconGap;

  return (
    <View style={containerStyle}>
      <PregnancyDetailsFieldLabel label={label} optional={optional} />

      <TouchableOpacity
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        activeOpacity={0.7}
        style={[styles.box, box, !!error && styles.boxError]}
      >
        <View style={{ marginRight: slotGap }}>{leftIcon}</View>
        <Text
          numberOfLines={1}
          style={[styles.value, { fontSize: fs('input') }, value === '' && styles.placeholder]}
        >
          {value === '' ? placeholder : value}
        </Text>
        {rightSlot}
      </TouchableOpacity>

      {!!error && <Text style={[styles.errorText, { fontSize: fs('error') }]}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  // PregnancyDetailsTextField's inputRow, so a trigger and a text box line up.
  box: {
    height: dimens.inputHeight,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.registrationFieldBorder,
    flexDirection: 'row',
    alignItems: 'center',
  },

  boxError: {
    borderColor: colors.error,
  },

  value: {
    flex: 1,
    color: colors.primaryTextFigma,
  },

  placeholder: {
    color: colors.placeholder,
  },

  errorText: {
    color: colors.error,
    marginTop: 4,
  },
});
