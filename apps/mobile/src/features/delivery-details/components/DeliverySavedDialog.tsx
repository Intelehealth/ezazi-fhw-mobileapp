import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { DeliverySummary } from '@ezazi/clinical-rules';

import { colors, letterSpacing, spacing } from '@/core/config/theme';
import { deliverySummaryRows } from '@/core/delivery/summaryCells';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { SummaryGrid } from '@/core/ui/SummaryGrid';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

import type { DeliveryHeaderPatient } from '../stores/useDeliveryHeaderViewModel';
import { DELIVERY_TEST_IDS } from '../testIds';

interface DeliverySavedDialogProps {
  readonly visible: boolean;
  /** A new delivery, or an edit of the saved one (decided 2026-12-29: other title, one button). */
  readonly kind: 'saved' | 'updated';
  readonly patient: DeliveryHeaderPatient | null;
  readonly summary: DeliverySummary;
  /** "Continue to Early Postpartum" / "Back to Timeline", and the ✕ and device Back. */
  readonly onContinue: () => void;
  /** "Back to Dashboard" (new delivery only). */
  readonly onDashboard: () => void;
}

/**
 * After the delivery save (Figma "Delivery recorded successfully" 1:8339, decided 2026-12-29; Android only toasts):
 * the success dialog with the patient and the delivery summary, then Continue to Early Postpartum (back to the
 * Timeline) or Back to Dashboard (Home). The ✕ and Back continue. After an edit: "Delivery updated successfully" and one
 * Back to Timeline button.
 */
export const DeliverySavedDialog: React.FC<DeliverySavedDialogProps> = ({
  visible,
  kind,
  patient,
  summary,
  onContinue,
  onDashboard,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, fromFigma, cornerRadius } = useResponsive();
  const unit = (figma: number, phone: number) => (isTablet ? fromFigma(figma) : phone);
  const saved = kind === 'saved';
  const rows = deliverySummaryRows(
    t,
    summary,
    patient ? { name: patient.name, ageText: patient.ageText ?? t('deliverySummary.noValue') } : undefined,
  );

  return (
    <ConfirmDialog
      variant="figmaModal"
      visible={visible}
      tone="success"
      title={t(saved ? 'delivery.success.title' : 'delivery.success.updatedTitle')}
      message={t(saved ? 'delivery.success.message' : 'delivery.success.updatedMessage')}
      confirmLabel={t(saved ? 'delivery.success.continue' : 'delivery.success.backToTimeline')}
      onConfirm={onContinue}
      cancelLabel={saved ? t('delivery.success.dashboard') : undefined}
      onCancel={saved ? onDashboard : undefined}
      onClose={onContinue}
      stackButtons
      testID={DELIVERY_TEST_IDS.savedDialog}
    >
      <View style={[styles.card, { borderRadius: cornerRadius }]} testID={DELIVERY_TEST_IDS.savedSummary}>
        <View style={[styles.header, { paddingHorizontal: unit(24, spacing.md), paddingVertical: unit(16, spacing.sm) }]}>
          <Text style={[styles.headerLabel, { fontSize: fs('successFieldLabel') }]}>{t('deliverySummary.patientId')}</Text>
          <Text style={[styles.headerValue, { fontSize: fs('successSectionTitle') }]}>{patient?.patientId ?? ''}</Text>
        </View>
        <View style={{ padding: unit(24, spacing.md) }}>
          <SummaryGrid rows={rows} />
        </View>
      </View>
    </ConfirmDialog>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: colors.successSectionBorder,
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.successSectionHeaderBg,
  },
  headerLabel: { color: colors.textSecondary, fontWeight: '700', textTransform: 'uppercase', letterSpacing: letterSpacing.caps },
  headerValue: { color: colors.deliveryChipSelectedText, fontWeight: '700' },
});
