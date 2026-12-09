import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radii } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { ObservationPillKind } from '../domain/searchPatient.types';

/**
 * The capitalised status pill on a patient card, in its three colours. It is a
 * VIEW ONLY: it holds no rule about which state a patient is in — the kind
 * arrives decided, and the labour module owns the deciding.
 */
const PILL_COLOURS: Record<ObservationPillKind, { bg: string; text: string }> = {
  due: { bg: colors.observationDueBg, text: colors.observationDueText },
  missed: { bg: colors.observationMissedBg, text: colors.observationMissedText },
  next: { bg: colors.observationNextBg, text: colors.primary },
};

const PILL_LABEL_KEY = {
  due: 'patientSearch.pill.due',
  missed: 'patientSearch.pill.missed',
  next: 'patientSearch.pill.next',
} as const satisfies Record<ObservationPillKind, string>;

export const ObservationPill: React.FC<{ kind: ObservationPillKind }> = ({ kind }) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();

  const { bg, text } = PILL_COLOURS[kind];

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: bg,
          // Figma 5 / 10.
          paddingVertical: isTablet ? scale(3.75) : 4,
          paddingHorizontal: isTablet ? scale(7.5) : 8,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[styles.label, { color: text, fontSize: fs('patientListPill') }]}
      >
        {t(PILL_LABEL_KEY[kind])}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    borderRadius: radii.pill,
  },

  label: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
  },
});
