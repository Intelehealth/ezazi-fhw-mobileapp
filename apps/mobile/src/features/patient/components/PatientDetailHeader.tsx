import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The title block and the X at the top of both patient detail screens, lifted
 * out of the registration popup unchanged. The two frames draw it identically
 * apart from the subtitle, which only the popup has.
 *
 * TRANSLATES NOTHING. Every string arrives ready, the accessibility label
 * included — the same contract SummarySection keeps, so there is one level of
 * translating in this folder and not two.
 *
 * TOUCHABLEOPACITY, NOT PRESSABLE. The X on the two registration screens dims
 * on touch (RegistrationStepLayout.tsx), and the one here has to answer a tap
 * the same way. A bare Pressable gives no feedback at all.
 *
 * The glyph is HALF `registrationCloseSize` and the `hitSlop` is the other
 * half. That split is RegistrationStepLayout's, and it is why the X on every
 * screen in this flow is the same size and the same target.
 */
interface PatientDetailHeaderProps {
  /** Already translated. */
  title: string;
  /**
   * Already translated, and OMITTED ON THE PROFILE — that frame has no
   * subtitle. When it is absent no `Text` is rendered at all, not an empty
   * one: an empty Text inside this column's `gap: 6` leaves a 6dp hole under
   * the title.
   */
  subtitle?: string;
  onClose: () => void;
  /** Already translated. */
  closeAccessibilityLabel: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PatientDetailHeader: React.FC<PatientDetailHeaderProps> = ({
  title,
  subtitle,
  onClose,
  closeAccessibilityLabel,
  containerStyle,
}) => {
  const { fs, isTablet, scale } = useResponsive();

  const closeSize = isTablet
    ? scale(dimens.registrationCloseSize.tablet)
    : dimens.registrationCloseSize.phone;

  return (
    <View style={[styles.titleRow, containerStyle]}>
      <View style={styles.titleColumn}>
        <Text style={[styles.title, { fontSize: fs('registrationTitle') }]}>{title}</Text>

        {subtitle === undefined ? null : (
          <Text style={[styles.subtitle, { fontSize: fs('registrationSubtitle') }]}>
            {subtitle}
          </Text>
        )}
      </View>

      <TouchableOpacity
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={closeAccessibilityLabel}
        hitSlop={closeSize / 2}
      >
        <AppIcon name="close" size={closeSize / 2} color={colors.primaryTextFigma} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },

  titleColumn: {
    flex: 1,
    gap: 6,
  },

  title: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
    letterSpacing: -0.5,
  },

  subtitle: {
    color: colors.registrationSubtitle,
    fontWeight: '400',
  },
});
