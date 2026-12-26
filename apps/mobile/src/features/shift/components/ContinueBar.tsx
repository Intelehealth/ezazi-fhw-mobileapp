import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, dimens } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * The white bar at the bottom of End Shift and Transfer Patients To: a line
 * across the top, then the Continue button, then the bottom safe area.
 * Figma 172:4964. In normal flow, so the list above it ends where it starts.
 */
export interface ContinueBarProps {
  onPress: () => void;
}

export const ContinueBar: React.FC<ContinueBarProps> = ({ onPress }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const insets = useSafeAreaInsets();

  const line = isTablet ? scale(dimens.shiftBarLine.tablet) : dimens.shiftBarLine.phone;
  const padY = isTablet ? scale(dimens.shiftBarPadY.tablet) : dimens.shiftBarPadY.phone;
  const padX = isTablet ? scale(dimens.shiftPadX.tablet) : dimens.shiftPadX.phone;

  return (
    <View
      testID={SHIFT_TEST_IDS.continueBar.bar}
      style={[
        styles.bar,
        {
          borderTopWidth: line,
          paddingTop: padY,
          paddingBottom: padY + insets.bottom,
          paddingHorizontal: padX,
        },
      ]}
    >
      <AppButton label={t('common.continue')} gradient onPress={onPress} />
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.white,
    borderTopColor: colors.shiftCardBorder,
  },
});
