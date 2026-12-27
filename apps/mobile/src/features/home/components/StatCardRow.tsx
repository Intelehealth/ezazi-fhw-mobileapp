import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { StatCard } from './StatCard';
import { HOME_TEST_IDS } from '../testIds';

/**
 * The three stat cards across the top of Home. Figma 1:23472.
 *
 * The numbers come from the screen; this row only draws them. What each card
 * counts, and where its tap leads, is not settled yet, so nothing here counts
 * or navigates.
 */

export interface StatCardRowProps {
  patientsInCare: number | string;
  outcomePending: number | string;
  completedVisits: number | string;
  onPatientsInCare?: () => void;
  onOutcomePending?: () => void;
  onCompletedVisits?: () => void;
}

export const StatCardRow: React.FC<StatCardRowProps> = ({
  patientsInCare,
  outcomePending,
  completedVisits,
  onPatientsInCare,
  onOutcomePending,
  onCompletedVisits,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();

  const gap = isTablet ? scale(dimens.statCardGap.tablet) : dimens.statCardGap.phone;

  return (
    <View style={[styles.row, { gap }]}>
      <View style={styles.cell}>
        <StatCard
          testID={HOME_TEST_IDS.statCardRow.care}
          variant="care"
          label={t('home.statPatientsInCare')}
          value={patientsInCare}
          onPress={onPatientsInCare}
        />
      </View>
      <View style={styles.cell}>
        <StatCard
          testID={HOME_TEST_IDS.statCardRow.pending}
          variant="pending"
          label={t('home.statOutcomePending')}
          value={outcomePending}
          onPress={onOutcomePending}
        />
      </View>
      <View style={styles.cell}>
        <StatCard
          testID={HOME_TEST_IDS.statCardRow.completed}
          variant="completed"
          label={t('home.statCompletedVisit')}
          value={completedVisits}
          onPress={onCompletedVisits}
        />
      </View>
    </View>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },

  // Each card takes a third of the row; the card itself grows with its text.
  cell: {
    flex: 1,
  },
});
