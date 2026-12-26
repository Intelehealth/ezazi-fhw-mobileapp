import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * The Transferring Patients popup while the handover runs. Figma 172:4750:
 * title, line and a progress bar, no buttons. The caller supplies `progress`
 * (0 to 1). With no `onClose` there is no ✕ and Back does nothing.
 */
export interface TransferringDialogProps {
  visible: boolean;
  /** 0 to 1; values outside are clamped. */
  progress: number;
  /** The ✕ and the device Back button. Left out, the person cannot close it. */
  onClose?: () => void;
  testID?: string;
}

export const TransferringDialog: React.FC<TransferringDialogProps> = ({
  visible,
  progress,
  onClose,
  testID,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();

  const barHeight = isTablet
    ? scale(dimens.transferBarHeight.tablet)
    : dimens.transferBarHeight.phone;
  const p = Math.min(1, Math.max(0, progress));

  return (
    <ConfirmDialog
      visible={visible}
      tone="info"
      title={t('endShift.transferringTitle')}
      message={t('endShift.transferringMessage')}
      onClose={onClose}
      testID={testID}
    >
      <View
        testID={SHIFT_TEST_IDS.transferring.bar}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
        style={[styles.track, { height: barHeight, borderRadius: barHeight / 2 }]}
      >
        {/* Rounded at both ends, as Figma draws the fill. */}
        <View
          testID={SHIFT_TEST_IDS.transferring.fill}
          style={[styles.fill, { width: `${p * 100}%`, borderRadius: barHeight / 2 }]}
        />
      </View>
    </ConfirmDialog>
  );
};

const styles = StyleSheet.create({
  // Figma 172:4750: a #EFEDF9 track, filled in the brand purple from the left.
  track: {
    backgroundColor: colors.shiftChipBg,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
  },
});
