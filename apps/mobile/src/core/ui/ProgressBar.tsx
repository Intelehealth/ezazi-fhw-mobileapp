import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * A dialog's progress bar (Figma 172:4722 and 172:4750): a lilac track filled in the brand
 * purple from the left, rounded at both ends. `progress` is 0 to 1; values outside are clamped.
 * The fill's test id is the bar's with `-fill` added.
 */
export interface ProgressBarProps {
  progress: number;
  testID?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ progress, testID }) => {
  const { isTablet, scale } = useResponsive();
  const barHeight = isTablet
    ? scale(dimens.transferBarHeight.tablet)
    : dimens.transferBarHeight.phone;
  const p = Math.min(1, Math.max(0, progress));

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
      style={[styles.track, { height: barHeight, borderRadius: barHeight / 2 }]}
    >
      <View
        testID={testID && `${testID}-fill`}
        style={[styles.fill, { width: `${p * 100}%`, borderRadius: barHeight / 2 }]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  track: {
    backgroundColor: colors.shiftChipBg,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
});
