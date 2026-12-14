import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { colors, deliveryUi, spacing } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

import { DELIVERY_TEST_IDS } from '../testIds';

interface DeliveryActionBarProps {
  /** Back shows from the second tab on (Figma: the first tab has Next alone). */
  showBack: boolean;
  onBack: () => void;
  onNext: () => void;
  /** Next, Continue, or Save on the last tab (i18n key). */
  nextLabelKey: string;
  nextDisabled: boolean;
  /**
   * `card` (tablet, upright; Figma): the buttons are the bottom of the card and scroll with it, no bar of their own.
   * `bar` (default): a fixed bar with a top border, for the phone and a tablet turned sideways.
   */
  placement?: 'bar' | 'card';
}

/**
 * The form's fixed bottom bar (Figma "Delivery Details"): a full-width gradient Next on the first tab; Back beside a wider
 * gradient Continue after it. The last tab's button is Save (Android's button; the Figma frame for it was not readable).
 */
export const DeliveryActionBar: React.FC<DeliveryActionBarProps> = ({
  showBack,
  onBack,
  onNext,
  nextLabelKey,
  nextDisabled,
  placement = 'bar',
}) => {
  const { t } = useTranslation();
  const { isTablet, fromFigma } = useResponsive();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        placement === 'bar' && styles.container,
        placement === 'card'
          ? undefined
          : isTablet
          ? { paddingHorizontal: fromFigma(40), paddingTop: fromFigma(25), paddingBottom: insets.bottom + fromFigma(24) }
          : { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md },
      ]}
    >
      <View style={[styles.row, { gap: isTablet ? fromFigma(deliveryUi.buttonGap) : spacing.sm }]}>
        {showBack && (
          <AppButton
            label={t('delivery.back')}
            onPress={onBack}
            variant="secondary"
            size="large"
            style={isTablet ? { width: fromFigma(deliveryUi.backWidth) } : styles.back}
            testID={DELIVERY_TEST_IDS.back}
          />
        )}
        <AppButton
          label={t(nextLabelKey)}
          onPress={onNext}
          disabled={nextDisabled}
          disabledTone="brand"
          gradient
          size="large"
          style={isTablet ? styles.nextFill : styles.next}
          testID={DELIVERY_TEST_IDS.next}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.headerDividerFigma,
  },
  row: {
    flexDirection: 'row',
  },
  // Figma 1:14749: Back 187 wide, Continue fills the rest (tablet); on the phone Back is a third as wide as Continue.
  back: {
    flex: 1,
  },
  next: {
    flex: 3,
  },
  nextFill: {
    flex: 1,
  },
});
