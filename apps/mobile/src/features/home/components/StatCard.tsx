import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon, type IconName } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { CARD_SHADOW } from './cardShadow';

/**
 * One stat card on Home - a tinted box with a white icon circle at the top and,
 * at the bottom, the label over the number with a chevron beside them.
 * Figma 1:23472.
 *
 * The label arrives translated; nothing here reads i18n. What the card counts
 * and where its tap leads are the screen's business. With no handler it is
 * drawn exactly the same, but cannot be pressed.
 */

export type StatCardVariant = 'care' | 'pending' | 'completed';

export interface StatCardProps {
  variant: StatCardVariant;
  label: string;
  value: number | string;
  onPress?: () => void;
  testID?: string;
}

interface VariantLook {
  background: string;
  icon: IconName;
  iconColor: string;
  chevronColor: string;
}

// Figma draws the Completed Visit chevron in the primary colour, not in green.
const LOOKS: Record<StatCardVariant, VariantLook> = {
  care: {
    background: colors.statCareBg,
    icon: 'userHeart',
    iconColor: colors.primary,
    chevronColor: colors.primary,
  },
  pending: {
    background: colors.statPendingBg,
    icon: 'usersGroup',
    iconColor: colors.statPendingAccent,
    chevronColor: colors.statPendingAccent,
  },
  completed: {
    background: colors.statCompletedBg,
    icon: 'userCheck',
    iconColor: colors.statCompletedIcon,
    chevronColor: colors.primary,
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  variant,
  label,
  value,
  onPress,
  testID,
}) => {
  const { isTablet, scale, fs } = useResponsive();
  const look = LOOKS[variant];

  const minHeight = isTablet ? scale(dimens.statCardHeight.tablet) : dimens.statCardHeight.phone;
  const radius = isTablet ? scale(dimens.statCardRadius.tablet) : dimens.statCardRadius.phone;
  // Padding, chevron and its gap are the card's own tokens: on a phone three
  // cards share one width, so these are tighter than the shared Home sizes and
  // whole words still fit in a third of the screen.
  const inset = isTablet ? scale(dimens.statCardPadding.tablet) : dimens.statCardPadding.phone;
  const circle = isTablet ? scale(dimens.homeIconCircle.tablet) : dimens.homeIconCircle.phone;
  const iconSize = isTablet ? scale(dimens.statCardIcon.tablet) : dimens.statCardIcon.phone;
  const chevron = isTablet ? scale(dimens.statCardChevron.tablet) : dimens.statCardChevron.phone;
  const chevronGap = isTablet
    ? scale(dimens.statCardChevronGap.tablet)
    : dimens.statCardChevronGap.phone;
  const labelLineH = isTablet
    ? scale(dimens.statCardLabelLineHeight.tablet)
    : dimens.statCardLabelLineHeight.phone;
  const numberLineH = isTablet
    ? scale(dimens.statCardNumberLineHeight.tablet)
    : dimens.statCardNumberLineHeight.phone;

  // No handler means nothing to press, so the card reads as disabled.
  const isDisabled = !onPress;

  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityState={{ disabled: isDisabled }}
      style={[
        styles.card,
        CARD_SHADOW,
        { minHeight, borderRadius: radius, padding: inset, backgroundColor: look.background },
      ]}
    >
      <View
        style={[styles.circle, { width: circle, height: circle, borderRadius: circle / 2 }]}
      >
        <AppIcon name={look.icon} size={iconSize} color={look.iconColor} />
      </View>

      <View style={styles.bottom}>
        <View style={styles.text}>
          {/* core/ui/Text keeps a caller's own fontFamily. */}
          {/* On a phone the label stays at 12 dp: its column fits "Completed" only up to
              1.07×, and larger text breaks the word in two. Tablets have room, so they scale. */}
          <Text
            allowFontScaling={isTablet ? undefined : false}
            style={[
              styles.label,
              { fontSize: fs('statCardLabel'), lineHeight: labelLineH },
            ]}
          >
            {label}
          </Text>
          {/* Figma asks for Lato ExtraBold (800); Lato ships no 800 face, so Text draws it Bold. */}
          <Text
            style={[
              styles.number,
              { fontSize: fs('statCardNumber'), lineHeight: numberLineH },
            ]}
          >
            {value}
          </Text>
        </View>

        <View style={{ marginLeft: chevronGap }}>
          <AppIcon name="chevronRightLine" size={chevron} color={look.chevronColor} />
        </View>
      </View>
    </TouchableOpacity>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // minHeight, never height: the text follows the system font size. flexGrow
  // fills the cell it sits in, so a card whose label wraps does not stand
  // taller than the other two.
  card: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },

  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },

  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  text: {
    flex: 1,
  },

  label: {
    fontFamily: 'DMSans_400Regular',
    color: colors.homeMutedText,
  },

  number: {
    fontWeight: '800',
    color: colors.successTextDark,
  },
});
