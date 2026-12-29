import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { DeliverySummary } from '@ezazi/clinical-rules';

import { colors, deliveryUi, letterSpacing, radii, spacing } from '@/core/config/theme';
import { deliverySummaryRows } from '@/core/delivery/summaryCells';
import { InlinePanel } from '@/core/ui/InlinePanel';
import { SummaryGrid } from '@/core/ui/SummaryGrid';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

import { LABOUR_TEST_IDS } from '../testIds';

interface EarlyPostpartumViewProps {
  readonly summary: DeliverySummary;
  /** Edit is offered while the visit is open (decided 2026-12-29). */
  readonly canEdit: boolean;
  readonly onEdit: () => void;
  /** "Set up Monitoring": the postpartum set-up (next task); logs until then. */
  readonly onSetUpMonitoring: () => void;
}

/**
 * The Timeline once the delivery is saved (Figma "Stage 14" 1:8567, decided 2026-12-29): the "Early Postpartum" title,
 * the green DELIVERY RECORDED card with the Stage 3 details and Edit, and the "Set up Early Postpartum Monitoring"
 * panel. No Stage 1 / 2 history here (Figma); Android shows its first postpartum card instead.
 */
export const EarlyPostpartumView: React.FC<EarlyPostpartumViewProps> = ({
  summary,
  canEdit,
  onEdit,
  onSetUpMonitoring,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, fromFigma, fromFigmaExact, cornerRadius } = useResponsive();
  const unit = (figma: number, phone: number) => (isTablet ? fromFigma(figma) : phone);

  return (
    <View style={{ gap: unit(24, spacing.md) }} testID={LABOUR_TEST_IDS.timeline.earlyPostpartum}>
      {/* Figma: Lato Black 32 on the tablet, as the Stage 3 title (pixel check by eye 2026-12-29). */}
      <Text
        style={[
          styles.title,
          { fontSize: isTablet ? fromFigma(32) : fs('registrationTitle') },
          isTablet && {
            fontFamily: deliveryUi.blackFont,
            fontWeight: 'normal',
            letterSpacing: fromFigmaExact(deliveryUi.titleTracking),
          },
        ]}
      >
        {t('timeline.earlyPostpartum.title')}
      </Text>

      <View
        style={[
          styles.card,
          { borderRadius: cornerRadius, padding: unit(19, spacing.md), gap: unit(16, spacing.sm) },
        ]}
        testID={LABOUR_TEST_IDS.timeline.deliveryRecorded}
      >
        <View style={styles.cardHeader}>
          <View
            style={[
              styles.chip,
              { paddingHorizontal: unit(12, spacing.sm), paddingVertical: unit(5, spacing.xs) },
            ]}
          >
            <Text style={[styles.chipLabel, { fontSize: fs('timelineCardLabel') }]}>
              {t('timeline.earlyPostpartum.deliveryRecorded')}
            </Text>
          </View>
          {canEdit && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('timeline.earlyPostpartum.editA11y')}
              hitSlop={spacing.sm}
              onPress={onEdit}
              testID={LABOUR_TEST_IDS.timeline.deliveryEdit}
            >
              <Text style={[styles.edit, { fontSize: fs('successSectionTitle') }]}>
                {t('timeline.earlyPostpartum.edit')}
              </Text>
            </Pressable>
          )}
        </View>
        <View style={{ paddingHorizontal: unit(24, spacing.sm) }}>
          <SummaryGrid rows={deliverySummaryRows(t, summary)} leftColumnFigma={246} />
        </View>
      </View>

      {/* Figma: 70 between the card and the panel, 24 above the card. */}
      <View style={{ marginTop: unit(70 - 24, spacing.sm) }}>
        <InlinePanel
          title={t('timeline.earlyPostpartum.setUpTitle')}
          supporting={t('timeline.earlyPostpartum.setUpSupporting')}
          buttonLabel={t('timeline.earlyPostpartum.setUpButton')}
          onPress={onSetUpMonitoring}
          testID={LABOUR_TEST_IDS.timeline.setUpMonitoring}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  title: { color: colors.primaryTextDarkFigma, fontWeight: '700' },
  card: {
    backgroundColor: colors.timelineCompletedBg,
    borderWidth: 1,
    borderColor: colors.timelineCompletedBorder,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: { backgroundColor: colors.timelineCompletedChipBg, borderRadius: radii.pill },
  chipLabel: {
    color: colors.timelineCompletedChipText,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.timelineChip,
  },
  edit: { color: colors.deliveryChipSelectedText, fontWeight: '700' },
});
