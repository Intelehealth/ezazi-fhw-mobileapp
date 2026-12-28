import React from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { SHIFT_TEST_IDS } from '../testIds';
import { ShiftPickCard } from './ShiftPickCard';

/**
 * The Confirm Patient Handover popup at the end of End Shift. Figma 172:4650,
 * drawn in ConfirmDialog's look so it matches every other dialog. Shows the
 * receiving nurse and the patients as plain cards (no checkboxes), then Go Back
 * and Confirm Handover. Props only: the caller opens it and acts on the buttons.
 */
export interface ConfirmHandoverDialogProps {
  visible: boolean;
  nurse: { name: string; role?: string; unit?: string };
  patients: { id: string; name: string; openmrsId?: string; stage?: number }[];
  /** Go Back, the ✕ and the device Back button. */
  onGoBack: () => void;
  /** Left out, Confirm Handover is drawn greyed out (the handover is not built yet). */
  onConfirm?: () => void;
  testID?: string;
}

export const ConfirmHandoverDialog: React.FC<ConfirmHandoverDialogProps> = ({
  visible,
  nurse,
  patients,
  onGoBack,
  onConfirm,
  testID,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const { height } = useWindowDimensions();

  const pick = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;

  const headingStyle = [
    styles.heading,
    { fontSize: fs('shiftCount'), lineHeight: pick(dimens.shiftCountLineHeight) },
  ];
  const headingGap = pick(dimens.handoverHeadingGap);
  const sectionGap = pick(dimens.handoverSectionGap);
  const rowGap = pick(dimens.shiftRowGap);

  return (
    <ConfirmDialog
      visible={visible}
      tone="info"
      title={t('endShift.confirmTitle')}
      message={t('endShift.confirmMessage')}
      cancelLabel={t('endShift.goBack')}
      onCancel={onGoBack}
      confirmLabel={t('endShift.confirmHandover')}
      onConfirm={onConfirm ?? noop}
      confirmDisabled={onConfirm === undefined}
      testID={testID}
    >
      <Text style={headingStyle}>{t('endShift.receivingHeading')}</Text>

      <View style={{ marginTop: headingGap }}>
        <ShiftPickCard
          filled
          name={nurse.name}
          detail={nurse.role}
          tag={nurse.unit}
          testID={SHIFT_TEST_IDS.confirmHandover.nurse}
        />
      </View>

      <Text style={[headingStyle, { marginTop: sectionGap }]}>{t('endShift.patientsHeading')}</Text>

      {/* A fifth of the screen at most, so the whole dialog fits a 360 × 640 phone at 1.3× text. */}
      <ScrollView
        testID={SHIFT_TEST_IDS.confirmHandover.patients}
        style={[{ marginTop: sectionGap }, { maxHeight: Math.round(height * 0.2) }]}
      >
        {patients.map((patient, index) => (
          <View key={patient.id} style={index > 0 ? { marginTop: rowGap } : undefined}>
            <ShiftPickCard
              name={patient.name}
              detail={patient.openmrsId}
              tag={
                patient.stage !== undefined
                  ? t('endShift.stage', { stage: patient.stage })
                  : undefined
              }
              testID={SHIFT_TEST_IDS.confirmHandover.handoverPatient(patient.id)}
            />
          </View>
        ))}
      </ScrollView>
    </ConfirmDialog>
  );
};

const noop = () => undefined;

const styles = StyleSheet.create({
  heading: {
    color: colors.shiftText,
    fontWeight: '700',
  },
});
