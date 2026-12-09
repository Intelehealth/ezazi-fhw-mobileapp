import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * Search Patient's header: the outlined back button, the title and the
 * subtitle. Its own component because no header in the app has all three —
 * PatientDetailHeader puts its X on the right and has no back button.
 *
 * TRANSLATES NOTHING, PatientDetailHeader's contract: every string arrives
 * ready, the accessibility label included.
 */
interface SearchPatientHeaderProps {
  /** Already translated. */
  title: string;
  /** Already translated. */
  subtitle: string;
  onBack: () => void;
  /** Already translated. */
  backAccessibilityLabel: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const SearchPatientHeader: React.FC<SearchPatientHeaderProps> = ({
  title,
  subtitle,
  onBack,
  backAccessibilityLabel,
  containerStyle,
}) => {
  const { fs, isTablet, scale, cornerRadius } = useResponsive();

  const backSize = isTablet
    ? scale(dimens.patientBackButton.tablet)
    : dimens.patientBackButton.phone;

  const glyphSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;

  return (
    <View
      // Figma 18.
      style={[styles.row, { gap: isTablet ? scale(13.5) : 12 }, containerStyle]}
    >
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={backAccessibilityLabel}
        onPress={onBack}
        style={[
          styles.back,
          {
            width: backSize,
            height: backSize,
            borderRadius: cornerRadius,
            // Figma 1.6.
            borderWidth: isTablet ? scale(1.2) : 1,
          },
        ]}
      >
        <AppIcon name="chevronLeft" size={glyphSize} color={colors.primaryTextFigma} />
      </TouchableOpacity>

      <View style={[styles.column, { gap: isTablet ? scale(6) : 6 }]}>
        <Text style={[styles.title, { fontSize: fs('registrationTitle') }]}>{title}</Text>

        <Text style={[styles.subtitle, { fontSize: fs('registrationSubtitle') }]}>{subtitle}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  back: {
    backgroundColor: colors.white,
    borderColor: colors.borderFigma,
    alignItems: 'center',
    justifyContent: 'center',
  },

  column: {
    flex: 1,
  },

  title: {
    color: colors.primaryTextFigma,
    fontWeight: '900',
    letterSpacing: -0.68,
  },

  subtitle: {
    color: colors.secondaryTextFigma,
    fontWeight: '400',
  },
});
