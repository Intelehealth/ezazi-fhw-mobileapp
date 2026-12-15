import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens, spacing } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { ProviderSummary } from '../stores/useFacilityDoctors';
import { NOT_APPLICABLE, NOT_APPLICABLE_FULL_TEXT } from '../domain/admissionValues';
import { MagnifierIcon } from './icons/MagnifierIcon';

/**
 * The doctor picker: a centred card with a search box over the list. Not
 * AppDropdown, which needs `measureInWindow` (jest cannot open it) and has no
 * search. It closes itself only from the X; the caller closes it after a pick.
 */
interface PregnancyDetailsDoctorListProps {
  visible: boolean;
  /** "Select Primary Doctor" or "Select Secondary Doctor". */
  title: string;
  doctors: ProviderSummary[];
  /** The picked doctor's stored id, or ''. Marks that row. */
  selectedUuid: string;
  /** The stored id and name of the tapped row. */
  onSelect: (uuid: string, name: string) => void;
  /** The X and hardware back. */
  onClose: () => void;
  /** Secondary only: "Not Applicable" as the first row. */
  showNotApplicable?: boolean;
}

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
  visible,
  title,
  doctors,
  selectedUuid,
  onSelect,
  onClose,
  showNotApplicable = false,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale, cornerRadius } = useResponsive();
  const [query, setQuery] = useState('');

  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone; // Figma 24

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

  const close = () => {
    setQuery('');
    onClose();
  };

  const pick = (row: DoctorRow) => {
    setQuery('');
    onSelect(row.uuid, row.name);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={close}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderRadius: cornerRadius }]}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { fontSize: fs('heading') }]}>{title}</Text>
            <TouchableOpacity
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t('pregnancyDetails.admission.a11y.closeDoctorList')}
              hitSlop={spacing.sm}
            >
              <AppIcon name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.searchRow, { borderRadius: cornerRadius }]}>
            <MagnifierIcon size={iconSize} color={colors.primaryTextFigma} />
            <TextInput
              style={[styles.searchInput, { fontSize: fs('input') }]}
              value={query}
              onChangeText={setQuery}
              placeholder={t('pregnancyDetails.admission.doctorPlaceholder')}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t('pregnancyDetails.admission.doctorPlaceholder')}
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>

          {rows.length === 0 ? (
            <Text style={[styles.empty, { fontSize: fs('option') }]}>
              {t('pregnancyDetails.admission.doctorListEmpty')}
            </Text>
          ) : (
            <FlatList
              data={rows}
              keyExtractor={(row) => row.key}
              style={styles.list}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View style={styles.separator} />}
              renderItem={({ item }) => {
                const isSelected = selectedUuid !== '' && item.uuid === selectedUuid;
                return (
                  <TouchableOpacity
                    style={[styles.row, isSelected && styles.rowSelected]}
                    onPress={() => pick(item)}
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
                );
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  // DiscardRegistrationDialog's backdrop and card; there is no Figma for this list.
  backdrop: {
    flex: 1,
    backgroundColor: colors.dialogOverlay,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },

  card: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '80%',
    backgroundColor: colors.white,
    padding: spacing.lg,
    gap: spacing.md,
    elevation: 8,
    ...Platform.select({
      ios: {
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
    }),
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },

  title: {
    flex: 1,
    color: colors.primaryTextFigma,
    fontWeight: '700',
  },

  // The search tab's box (SearchField.tsx:47-56).
  searchRow: {
    height: dimens.inputHeight,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  searchInput: {
    flex: 1,
    alignSelf: 'stretch',
    textAlignVertical: 'center',
    color: colors.primaryTextFigma,
    padding: 0,
    fontFamily: 'Lato_400Regular',
  },

  empty: {
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 20,
  },

  // Shrinks inside the card's maxHeight; scrolls when the list is long.
  list: {
    flexGrow: 0,
    flexShrink: 1,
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
