import React from 'react';
import { View } from 'react-native';
import { dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { HomePatientCard, type HomePatientCardProps } from './HomePatientCard';
import { HomePatientsHeader } from './HomePatientsHeader';
import { HOME_TEST_IDS } from '../testIds';

/**
 * The "PATIENTS (in care)" section on Home. Figma 1:23472.
 *
 * The header, then at most three cards, in the order given. With no patients
 * the whole section is hidden, header included (Arpan, 2026-12-25).
 */

export interface HomePatient extends Omit<HomePatientCardProps, 'onPress' | 'testID'> {
  id: string;
}

export interface HomePatientsSectionProps {
  patients: HomePatient[]; // already in order: the caller sorts (most urgent first)
  onViewAll?: () => void;
  onPatientPress?: (id: string) => void;
}

export const HomePatientsSection: React.FC<HomePatientsSectionProps> = ({
  patients,
  onViewAll,
  onPatientPress,
}) => {
  const { isTablet, scale } = useResponsive();

  if (patients.length === 0) return null;

  const gap = isTablet ? scale(dimens.homeSectionGap.tablet) : dimens.homeSectionGap.phone;

  return (
    <View>
      <HomePatientsHeader onViewAll={onViewAll} />
      {/* The first three only, as given: this does not sort. */}
      {patients.slice(0, 3).map(({ id, ...patient }) => (
        <View key={id} style={{ marginTop: gap }}>
          <HomePatientCard
            {...patient}
            testID={HOME_TEST_IDS.patientsSection.patient(id)}
            onPress={onPatientPress ? () => onPatientPress(id) : undefined}
          />
        </View>
      ))}
    </View>
  );
};
