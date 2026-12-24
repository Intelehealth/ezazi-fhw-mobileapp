import React from 'react';
import { StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens, letterSpacing } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The greeting at the top of Home - "Good afternoon, Payal". Figma 1:23472.
 *
 * It reads neither the clock nor the session: the screen picks the part of day
 * and passes the user's name. No `numberOfLines`, so a long name wraps instead
 * of being cut off.
 */

export type PartOfDay = 'morning' | 'afternoon' | 'evening';

export interface HomeGreetingProps {
  name: string;
  partOfDay: PartOfDay;
}

// One key per part of day, so nothing builds a key out of pieces.
const GREETING_KEY: Record<PartOfDay, string> = {
  morning: 'home.greetingMorning',
  afternoon: 'home.greetingAfternoon',
  evening: 'home.greetingEvening',
};

export const HomeGreeting: React.FC<HomeGreetingProps> = ({ name, partOfDay }) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs } = useResponsive();

  const lineHeight = isTablet
    ? scale(dimens.homeGreetingLineHeight.tablet)
    : dimens.homeGreetingLineHeight.phone;

  return (
    <Text
      accessibilityRole="header"
      style={[styles.greeting, { fontSize: fs('homeGreeting'), lineHeight }]}
    >
      {t(GREETING_KEY[partOfDay], { name })}
    </Text>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // 900 - core/ui/Text draws it in Lato Black.
  greeting: {
    fontWeight: '900',
    letterSpacing: letterSpacing.homeGreeting,
    color: colors.homeGreeting,
  },
});
