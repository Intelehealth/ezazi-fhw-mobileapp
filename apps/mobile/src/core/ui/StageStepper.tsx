import React from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, deliveryUi, dimens, radii, spacing } from '@/core/config/theme';

import { useResponsive } from './hooks/useResponsive';
import { Text } from './Text';

/** One segment of the stepper: its label as shown ("3. Delivery Outcome"), and where the visit is on it. */
export interface StageStep {
  key: string;
  label: string;
  state: 'done' | 'active' | 'pending';
}

interface StageStepperProps {
  steps: readonly StageStep[];
  /**
   * `delivery`: the Stage 3 form's strip (Figma 1:10985): 156-wide bars with a 32 gap, radius 4, every label in
   * SemiBold (drawn Bold, the closest bundled weight) in the dark text colour, a pending one in the secondary
   * colour. `default` is the Timeline's.
   */
  look?: 'default' | 'delivery';
}

/**
 * Segmented stepper across the top of a labour screen (Figma 296:812 Timeline, "Delivery Details" strip): a bar
 * over each label; done and active segments are filled, the active label is bold. It only draws; which step is
 * active is the screen's decision (Timeline: from the cards; Delivery Details: always the third).
 */
export const StageStepper: React.FC<StageStepperProps> = ({ steps, look = 'default' }) => {
  const { isTablet, fs, fromFigma } = useResponsive();
  const delivery = look === 'delivery';

  return (
    <View style={[styles.row, isTablet && { gap: fromFigma(delivery ? 32 : 24) }]}>
      {steps.map((step) => {
        const isActive = step.state === 'active';
        const isFilled = step.state !== 'pending';

        return (
          <View key={step.key} style={styles.segment}>
            <View
              style={[
                styles.bar,
                isTablet && { height: fromFigma(5), marginBottom: fromFigma(12) },
                delivery && { borderRadius: isTablet ? fromFigma(deliveryUi.stripBarRadius) : radii.sm },
                { backgroundColor: isFilled ? colors.primary : colors.borderFigma },
              ]}
            />
            <Text
              style={[
                { fontSize: isTablet ? fromFigma(16) : fs('timelineStageLabel') },
                delivery
                  ? [styles.labelDelivery, step.state === 'pending' && styles.labelInactive]
                  : isActive
                    ? styles.labelActive
                    : styles.labelInactive,
              ]}
              numberOfLines={1}
            >
              {step.label}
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
    gap: spacing.sm,
  },
  segment: {
    flex: 1,
  },
  bar: {
    height: dimens.stageProgressHeight,
    borderRadius: radii.progressBar,
    marginBottom: spacing.xs,
  },
  labelActive: {
    fontWeight: '700',
    color: colors.primaryTextFigma,
  },
  // Delivery look: every label is SemiBold in Figma (Bold here), dark; a pending one takes labelInactive's colour.
  labelDelivery: {
    fontWeight: '600',
    color: colors.primaryTextFigma,
  },
  labelInactive: {
    color: colors.secondaryTextFigma,
  },
});
