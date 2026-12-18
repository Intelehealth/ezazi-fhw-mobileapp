import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The flow's main button, Continue and Start Observation: a left-to-right
 * gradient (Figma 1:22377). A copy of PatientRegistrationButton. Disabled
 * only while a save runs.
 */
interface PregnancyDetailsGradientButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Placement only (margins) — never colors or sizing. */
  style?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsGradientButton: React.FC<PregnancyDetailsGradientButtonProps> = ({
  label,
  onPress,
  disabled = false,
  style,
}) => {
  const { isTablet, fs, cornerRadius } = useResponsive();
  // AppButton's flat height, so the Back beside it stands as tall.
  const height = isTablet ? dimens.buttonHeight.tablet : dimens.buttonHeight.phone;

  // The Figma disabled fill on both stops; two equal stops draw flat.
  const fill = disabled
    ? ([colors.buttonDisabledFigma, colors.buttonDisabledFigma] as const)
    : ([colors.primary, colors.registrationGradientEnd] as const);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      activeOpacity={0.85}
      style={style}
    >
      <LinearGradient
        colors={fill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.fill, { height, borderRadius: cornerRadius }]}
      >
        <Text style={[styles.label, { fontSize: fs('button') }]}>{label}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Figma: #2E1E91 → #3922CF, left to right.
  fill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  label: {
    color: colors.onPrimary,
    fontWeight: '600',
  },
});
