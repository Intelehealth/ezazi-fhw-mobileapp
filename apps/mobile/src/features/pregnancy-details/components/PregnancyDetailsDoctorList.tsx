import React from 'react';
import { Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { ProviderSummary } from '../stores/useFacilityDoctors';
import { NOT_APPLICABLE, NOT_APPLICABLE_FULL_TEXT } from '../domain/admissionValues';

/**
 * The doctor drop-down: the rows that match what is typed in the doctor box, in
 * a panel the field places under its box. No title, X or search box of its own:
 * the box above is the search. It filters the list it is given, in memory.
 */
interface PregnancyDetailsDoctorListProps {
  doctors: ProviderSummary[];
  /** What is typed in the doctor box; '' shows every row. */
  query: string;
  /** The picked doctor's stored id, or ''. Marks that row. */
  selectedUuid: string;
  /** The stored id and name of the tapped row. */
  onSelect: (uuid: string, name: string) => void;
  /** Secondary only: "Not Applicable" as the first row. */
  showNotApplicable?: boolean;
}

/** About five rows; more scroll inside. Step 1 makes this much room. */
export const DOCTOR_LIST_MAX_HEIGHT = 260;

/** Between the box and the list under it; step 1's room includes it. */
export const DOCTOR_LIST_GAP = 4;

/** `label` is what the row shows; `uuid` and `name` are what is stored. */
interface DoctorRow {
  key: string;
  uuid: string;
  name: string;
  label: string;
}

/** The legacy id and text (AdmissionDataActivity.kt:687-688). */
function toRow(doctor: ProviderSummary): DoctorRow {
  const name = `${doctor.given_name ?? ''} ${doctor.family_name ?? ''}`;
  return { key: doctor.uuid, uuid: doctor.useruuid ?? '', name, label: name };
}

export const PregnancyDetailsDoctorList: React.FC<PregnancyDetailsDoctorListProps> = ({
  doctors,
  query,
  selectedUuid,
  onSelect,
  showNotApplicable = false,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale, cornerRadius } = useResponsive();

  // The legacy search: trimmed, lower-cased `contains` (SearchableAdapter.java:44-53).
  const needle = query.trim().toLowerCase();
  const notApplicable: DoctorRow = {
    key: NOT_APPLICABLE,
    uuid: NOT_APPLICABLE,
    name: NOT_APPLICABLE_FULL_TEXT,
    label: t('pregnancyDetails.common.notApplicable'),
  };
  const allRows = showNotApplicable ? [notApplicable, ...doctors.map(toRow)] : doctors.map(toRow);
  const rows = allRows.filter((row) => row.label.toLowerCase().includes(needle));
  const maxHeight = isTablet ? scale(DOCTOR_LIST_MAX_HEIGHT) : DOCTOR_LIST_MAX_HEIGHT;

  return (
    <View style={[styles.panel, { borderRadius: cornerRadius, maxHeight }]}>
      {rows.length === 0 ? (
        <Text style={[styles.empty, { fontSize: fs('option') }]}>
          {t('pregnancyDetails.admission.doctorListEmpty')}
        </Text>
      ) : (
        <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {rows.map((item, index) => {
            const isSelected = selectedUuid !== '' && item.uuid === selectedUuid;
            return (
              <View key={item.key}>
                {index > 0 && <View style={styles.separator} />}
                <TouchableOpacity
                  style={[styles.row, isSelected && styles.rowSelected]}
                  onPress={() => onSelect(item.uuid, item.name)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={item.label}
                >
                  <Text
                    style={[
                      styles.rowText,
                      { fontSize: fs('option') },
                      isSelected && styles.rowTextSelected,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // The field's border, with a shadow so it reads as lying over the screen.
  panel: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.registrationFieldBorder,
    overflow: 'hidden',
    elevation: 4,
    ...Platform.select({
      ios: {
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
      },
    }),
  },

  empty: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Shrinks inside the panel's maxHeight; scrolls when the list is long.
  list: {
    flexGrow: 0,
  },

  // AppDropdown's rows (AppDropdown.tsx:217-237). Rows wrap: no numberOfLines.
  row: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },

  rowSelected: {
    backgroundColor: colors.inputBg,
  },

  rowText: {
    color: colors.textPrimary,
  },

  rowTextSelected: {
    color: colors.primary,
  },

  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
});
