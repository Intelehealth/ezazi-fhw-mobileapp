import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SummaryField } from './SummaryField';
import { SummarySection } from './SummarySection';
import type { RegisteredPatientSummary } from '../stores/useRegisteredPatient';

/**
 * The PERSONAL DETAILS card — a SummarySection wrapping the six-field grid.
 * Both the registration popup and the patient profile draw this one.
 *
 * TWO SECTIONS, NOT ONE COMBINED BODY (Arpan, 2026-12-06). A single component
 * holding both cards would hide the wiring from anyone who does not work in
 * this code daily. Two sections plus visible glue in each screen is the price
 * of the screens being readable.
 *
 * IT TRANSLATES ITS OWN LABELS and builds the three strings SummarySection
 * needs — the edit label and the two accessibility labels. SummarySection
 * stays the dumb one. That is one level of translating, not two.
 *
 * NO `field()` HELPER ANYWHERE. SummaryField takes `string | undefined` and
 * draws its own em dash, so the row's values go straight through and a null
 * row needs no special case here.
 */
interface PersonalDetailsSectionProps {
  /** The row, or null while it is being read and when the read found nothing. */
  patient: RegisteredPatientSummary | null;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PersonalDetailsSection: React.FC<PersonalDetailsSectionProps> = ({
  patient,
  expanded,
  onToggle,
  onEdit,
  containerStyle,
}) => {
  const { t } = useTranslation();

  const title = t('patient.personal.title');

  return (
    <SummarySection
      title={title}
      expanded={expanded}
      onToggle={onToggle}
      onEdit={onEdit}
      editLabel={t('patientDetail.edit')}
      a11yToggleLabel={
        expanded
          ? t('patientDetail.a11y.collapseSection', { section: title })
          : t('patientDetail.a11y.expandSection', { section: title })
      }
      a11yEditLabel={t('patientDetail.a11y.editSection', { section: title })}
      containerStyle={containerStyle}
    >
      {/* Left to right, top to bottom, read straight off the frame. */}
      <View style={styles.grid}>
        <View style={styles.row}>
          <View style={styles.column}>
            <SummaryField label={t('patientDetail.name')} value={patient?.name} />
          </View>
          <View style={styles.column}>
            <SummaryField label={t('patient.personal.gender')} value={patient?.gender} />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.column}>
            <SummaryField
              label={t('patient.personal.dateOfBirth')}
              value={patient?.dateOfBirth}
            />
          </View>
          <View style={styles.column}>
            <SummaryField label={t('patient.personal.age')} value={patient?.age} />
          </View>
        </View>

        {/* ALTERNATE MOBILE NUMBER is 24 characters and wraps to two lines
            in a half-width column on a phone while MOBILE NUMBER beside it
            stays on one. `alignItems: 'flex-start'` on the row is what
            keeps that from stretching the left column to match. */}
        <View style={styles.row}>
          <View style={styles.column}>
            <SummaryField
              label={t('patient.personal.mobileNumber')}
              value={patient?.mobileNumber}
            />
          </View>
          <View style={styles.column}>
            <SummaryField
              label={t('patient.personal.alternateMobileNumber')}
              value={patient?.alternateMobileNumber}
            />
          </View>
        </View>
      </View>
    </SummarySection>
  );
};

const styles = StyleSheet.create({
  // Row gap between the grid's rows — Figma 16 ÷ 1.3333.
  grid: {
    gap: 12,
  },

  // Copied verbatim from the two registration screens, `alignItems` included.
  // That one is load-bearing: without it a label that wraps to two lines in
  // one column drags the other column's box taller with it. Column gap is
  // Figma 18 ÷ 1.3333.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
  },

  column: {
    flex: 1,
  },
});
