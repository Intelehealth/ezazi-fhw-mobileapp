import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SummaryField } from './SummaryField';
import { SummarySection } from './SummarySection';
import type { RegisteredPatientSummary } from '../stores/useRegisteredPatient';

/**
 * The ADDRESS card — a SummarySection wrapping its grid. Both the
 * registration popup and the patient profile draw this one, unchanged. Six
 * fields: the seventh slot in the grid is the deliberate empty cell below.
 *
 * THE PROFILE GETS THE POPUP'S SECTION, POSTAL CODE INCLUDED (Arpan,
 * 2026-12-06). The profile frame shows VILLAGE / TOWN / CITY twice and no
 * postal code; that is a copy-paste slip in the design and it is not
 * reproduced here.
 *
 * IT TRANSLATES ITS OWN LABELS and builds the three strings SummarySection
 * needs. SummarySection stays the dumb one — one level of translating, not
 * two. Same contract as PersonalDetailsSection.
 *
 * NO `field()` HELPER ANYWHERE. SummaryField takes `string | undefined` and
 * draws its own em dash, so the row's values go straight through.
 */
interface AddressSectionProps {
  /** The row, or null while it is being read and when the read found nothing. */
  patient: RegisteredPatientSummary | null;
  expanded: boolean;
  onToggle: () => void;
  onEdit?: () => void;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const AddressSection: React.FC<AddressSectionProps> = ({
  patient,
  expanded,
  onToggle,
  onEdit,
  containerStyle,
}) => {
  const { t } = useTranslation();

  const title = t('patient.address.title');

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
      <View style={styles.grid}>
        <View style={styles.row}>
          <View style={styles.column}>
            <SummaryField label={t('patient.address.country')} value={patient?.country} />
          </View>
          <View style={styles.column}>
            <SummaryField label={t('patient.address.state')} value={patient?.state} />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.column}>
            <SummaryField label={t('patient.address.district')} value={patient?.district} />
          </View>
          <View style={styles.column}>
            <SummaryField label={t('patient.address.village')} value={patient?.village} />
          </View>
        </View>

        <View style={styles.row}>
          <View style={styles.column}>
            <SummaryField label={t('patient.address.postalCode')} value={patient?.postalCode} />
          </View>
          {/* A real empty cell, not an omission. The frame leaves this
              slot blank, and without the View POSTAL CODE stretches the
              full width and stops lining up with DISTRICT above it. */}
          <View style={styles.column} />
        </View>

        {/* Full width, below the grid's rows and outside any of them. The
            composed address is long and must wrap — SummaryField draws no
            numberOfLines, deliberately. */}
        <SummaryField label={t('patientDetail.fullAddress')} value={patient?.fullAddress} />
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
