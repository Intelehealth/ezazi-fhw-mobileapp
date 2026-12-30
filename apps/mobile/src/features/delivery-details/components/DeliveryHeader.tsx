import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { colors, deliveryUi, dimens, fontSizes, letterSpacing, spacing } from '@/core/config/theme';
import { HeaderShortcutChips } from '@/core/ui/HeaderShortcutChips';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { CloseXIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';

import type { DeliveryHeaderPatient } from '../stores/useDeliveryHeaderViewModel';
import { DELIVERY_TEST_IDS } from '../testIds';

interface DeliveryHeaderProps {
  /** Null while the patient is read: the bar keeps its close button and height. */
  patient: DeliveryHeaderPatient | null;
  /** The ✕: leaves like Back does (the screen asks first). */
  onClose: () => void;
  /** "View LCG" and "Postpartum Report": the same placeholders the Timeline's header has (the screens are not built). */
  onViewLcg: () => void;
  onViewPostpartumReport: () => void;
  /** Drawn inside the white header under the name row: the four-step strip (Figma 1:10966 encloses it). */
  children?: React.ReactNode;
}

/**
 * The delivery form's top bar (Figma "Delivery Details" 1:10966): name, "EZ-10517 · 28 years · G1", the View LCG and
 * Postpartum Report chips, the close on the right, then the strip, all in one white block with a #F1EFFA bottom border.
 */
export const DeliveryHeader: React.FC<DeliveryHeaderProps> = ({ patient, onClose, onViewLcg, onViewPostpartumReport, children }) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma, fromFigmaExact } = useResponsive();
  // The app draws edge to edge, so the header starts below the status bar's inset.
  const statusBarH = useSafeAreaInsets().top;
  const closeBox = isTablet ? fromFigma(deliveryUi.closeBox) : dimens.headerNavButton;

  return (
    <View
      style={[
        styles.container,
        isTablet
          ? {
              paddingTop: statusBarH + fromFigma(16),
              paddingBottom: fromFigma(deliveryUi.headerBottomPad),
              paddingHorizontal: fromFigma(deliveryUi.pageMargin),
            }
          : { paddingTop: statusBarH + spacing.md, paddingBottom: spacing.md, paddingHorizontal: spacing.lg },
      ]}
    >
      <View style={[styles.row, isTablet && { gap: fromFigma(18) }]}>
        <View style={styles.identity}>
          {patient && (
            <>
              {/* Figma: Lato Black 32, tracking -0.68. The fontWeight is reset because Android falls back to Roboto when it is set next to a custom family. */}
              <Text
                style={[
                  styles.name,
                  isTablet && {
                    fontSize: fromFigma(32),
                    letterSpacing: fromFigmaExact(deliveryUi.titleTracking),
                    fontFamily: deliveryUi.blackFont,
                    fontWeight: 'normal',
                  },
                ]}
                numberOfLines={1}
              >
                {patient.name}
              </Text>
              <Text
                style={[styles.subline, isTablet ? { fontSize: fromFigma(16), marginTop: fromFigma(8) } : { fontSize: fs('timelineDate') }]}
                numberOfLines={1}
              >
                {patient.identityLine}
              </Text>
            </>
          )}
        </View>
        {isTablet && <HeaderShortcutChips onViewLcg={onViewLcg} onViewPostpartumReport={onViewPostpartumReport} />}
        <TouchableOpacity
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('delivery.header.close')}
          hitSlop={Math.max(spacing.xs, Math.ceil((dimens.minTouchTarget - closeBox) / 2))}
          style={[styles.close, { width: closeBox, height: closeBox }]}
          activeOpacity={0.7}
          testID={DELIVERY_TEST_IDS.close}
        >
          <CloseXIcon size={closeBox} color={colors.primaryTextDarkFigma} />
        </TouchableOpacity>
      </View>
      {!isTablet && <HeaderShortcutChips onViewLcg={onViewLcg} onViewPostpartumReport={onViewPostpartumReport} />}
      {children ? <View style={{ marginTop: isTablet ? fromFigma(deliveryUi.stripGap) : spacing.md }}>{children}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.headerDividerFigma,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  identity: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: fontSizes.patientName.phone,
    fontWeight: '700',
    letterSpacing: letterSpacing.patientName,
    color: colors.primaryTextDarkFigma,
  },
  subline: {
    color: colors.secondaryTextFigma,
    marginTop: spacing.xs,
  },
  close: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
