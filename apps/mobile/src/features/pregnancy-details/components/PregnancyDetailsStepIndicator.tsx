import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/** 1 Admission, 2 Obstetric history, 3 Labour details, 4 Review. */
export type PregnancyDetailsStepNumber = 1 | 2 | 3 | 4;

export const PREGNANCY_DETAILS_STEP_COUNT = 4;

const STEP_LABEL_KEYS = [
  'pregnancyDetails.common.steps.admission',
  'pregnancyDetails.common.steps.obstetric',
  'pregnancyDetails.common.steps.labour',
  'pregnancyDetails.common.steps.review',
] as const;

/**
 * Four bars with a label under each (Figma 1:22304, 1:22109). A bar fills once
 * its step is reached; on Review the fourth is the darker text colour. Only
 * the current step's label is dark.
 */
interface PregnancyDetailsStepIndicatorProps {
  currentStep: PregnancyDetailsStepNumber;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsStepIndicator: React.FC<PregnancyDetailsStepIndicatorProps> = ({
  currentStep,
  containerStyle,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const gap = isTablet ? scale(6) : 6; // Figma 8
  const barHeight = isTablet ? scale(3.75) : 3.75; // Figma 5
  const barRadius = isTablet ? scale(3) : 3; // Figma 4
  const labelGap = isTablet ? scale(9) : 9; // Figma 12

  return (
    <View style={[styles.row, { gap }, containerStyle]}>
      {STEP_LABEL_KEYS.map((key, index) => {
        const step = index + 1;
        const reached = step <= currentStep;
        const barColor = !reached
          ? colors.borderFigma
          : step === PREGNANCY_DETAILS_STEP_COUNT
            ? colors.primaryTextFigma
            : colors.primary;

        return (
          <View key={key} style={styles.column}>
            <View
              testID={`pregnancy-details-step-bar-${step}`}
              style={[
                styles.bar,
                { height: barHeight, borderRadius: barRadius, backgroundColor: barColor },
              ]}
            />
            <Text
              // Phones wrap: a quarter of the width cannot hold "2. Obstetric history".
              numberOfLines={isTablet ? 1 : 2}
              style={[
                styles.label,
                { marginTop: labelGap, fontSize: fs('patientListStatus') },
                step === currentStep && styles.labelCurrent,
              ]}
            >
              {t(key)}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
  },

  column: {
    flex: 1,
  },

  // Figma bar 156 in a 180 column.
  bar: {
    width: '87%',
  },

  // Figma Bold 16 #7B7690; the current one #17133B.
  label: {
    color: colors.registrationSubtitle,
    fontWeight: '700',
  },

  labelCurrent: {
    color: colors.primaryTextFigma,
  },
});
