import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { syncNow } from '@/core/session/manualSync';
import { Text } from '@/core/ui/Text';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { ShiftHeader } from '../components/ShiftHeader';
import { ShiftSearchField } from '../components/ShiftSearchField';
import { ShiftPatientRow } from '../components/ShiftPatientRow';
import { ContinueBar } from '../components/ContinueBar';
import { matchesQuery } from '../domain/shiftSearch';
import { useHeldPatients } from '../stores/useHeldPatients';
import { useKeyboardShown } from '../stores/useKeyboardShown';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * End Shift: the nurse picks the patients to hand over. Figma 172:4964.
 * No app bar: the screen draws its own header under the status bar.
 */

type Props = NativeStackScreenProps<RootStackParamList, 'EndShift'>;

export const EndShiftScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const insets = useSafeAreaInsets();

  // The open visits this nurse holds, live; none until the first read. No stage line (plan D6).
  const patients = useHeldPatients() ?? [];
  const keyboardShown = useKeyboardShown();

  // Screen state, not a form or clinical data: the search text and the picked visit uuids.
  const [query, setQuery] = useState('');
  const [pickedIds, setPickedIds] = useState<string[]>([]);

  // A search (name, ID and bed, as the legacy's) hides cards but keeps their picks; a visit
  // no longer held drops out of both.
  const shown = patients.filter((patient) =>
    matchesQuery([patient.name, patient.openmrsId, patient.bed], query),
  );
  const picked = pickedIds.filter((id) => patients.some((patient) => patient.id === id));
  // While the keyboard is open the Continue bar steps aside, so the list keeps its room.
  const showContinue = picked.length > 0 && !keyboardShown;

  // Tapping a card adds its id, or takes it away if it is already picked.
  const togglePicked = (id: string) =>
    setPickedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const padX = isTablet ? scale(dimens.shiftPadX.tablet) : dimens.shiftPadX.phone;
  const headerTop = isTablet ? scale(dimens.shiftHeaderTop.tablet) : dimens.shiftHeaderTop.phone;
  const searchTop = isTablet ? scale(dimens.shiftSearchTop.tablet) : dimens.shiftSearchTop.phone;
  const rowGap = isTablet ? scale(dimens.shiftRowGap.tablet) : dimens.shiftRowGap.phone;
  const chipPadX = isTablet ? scale(dimens.shiftChipPadX.tablet) : dimens.shiftChipPadX.phone;
  const chipPadY = isTablet ? scale(dimens.shiftChipPadY.tablet) : dimens.shiftChipPadY.phone;
  const chipRadius = isTablet ? scale(dimens.shiftChipRadius.tablet) : dimens.shiftChipRadius.phone;
  const countLineHeight = isTablet
    ? scale(dimens.shiftCountLineHeight.tablet)
    : dimens.shiftCountLineHeight.phone;
  const chipLineHeight = isTablet
    ? scale(dimens.shiftChipLineHeight.tablet)
    : dimens.shiftChipLineHeight.phone;

  return (
    <View
      testID={SHIFT_TEST_IDS.endShift.screen}
      style={[styles.screen, { paddingTop: insets.top + headerTop }]}
    >
      {/* Edge-to-edge: the window does not shrink for the keyboard, so this lifts the list and Continue above it. */}
      <KeyboardSafeView style={{ flex: 1 }}>
        <View testID={SHIFT_TEST_IDS.endShift.top} style={{ paddingHorizontal: padX }}>
          <ShiftHeader
            title={t('endShift.title')}
            subtitle={t('endShift.subtitle')}
            onBack={() => navigation.goBack()}
            onSyncPress={syncNow}
          />

          <ShiftSearchField
            containerStyle={{ marginTop: searchTop }}
            accessibilityLabel={t('endShift.a11y.searchPatients')}
            value={query}
            onChangeText={setQuery}
          />

          <View style={[styles.countRow, { marginTop: rowGap }]}>
            <Text
              numberOfLines={1}
              style={[styles.count, { fontSize: fs('shiftCount'), lineHeight: countLineHeight }]}
            >
              {t('endShift.activePatients', { count: patients.length })}
            </Text>

            {/* Shown at 0 too. */}
            <View
              testID={SHIFT_TEST_IDS.endShift.selectedChip}
              style={[
                styles.chip,
                {
                  paddingHorizontal: chipPadX,
                  paddingVertical: chipPadY,
                  borderRadius: chipRadius,
                },
              ]}
            >
              <Text
                style={[styles.chipText, { fontSize: fs('shiftChip'), lineHeight: chipLineHeight }]}
              >
                {t('endShift.selected', { count: picked.length })}
              </Text>
            </View>
          </View>
        </View>

        {/* "handled": the first tap on a card works while the keyboard is open. */}
        <FlatList
          testID={SHIFT_TEST_IDS.endShift.patientList}
          style={[styles.list, { marginTop: rowGap }]}
          // With no Continue bar and no keyboard, the list itself clears the navigation bar.
          contentContainerStyle={{
            paddingHorizontal: padX,
            paddingBottom: rowGap + (showContinue || keyboardShown ? 0 : insets.bottom),
          }}
          data={shown}
          keyExtractor={(patient) => patient.id}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: rowGap }} />}
          renderItem={({ item }) => (
            <ShiftPatientRow
              testID={SHIFT_TEST_IDS.endShift.patient(item.id)}
              name={item.name}
              openmrsId={item.openmrsId}
              checked={picked.includes(item.id)}
              onToggle={() => togglePicked(item.id)}
            />
          )}
        />

        {showContinue ? (
          // Opens Transfer Patients To with the picked visits; that screen reads them back.
          <ContinueBar
            onPress={() => navigation.navigate('TransferPatients', { visitUuids: picked })}
          />
        ) : null}
      </KeyboardSafeView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.white,
  },

  list: {
    flex: 1,
  },

  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  // Shrinks before the chip does, and ends in "…" if it must.
  count: {
    flexShrink: 1,
    color: colors.shiftText,
    fontWeight: '700',
  },

  chip: {
    backgroundColor: colors.shiftChipBg,
  },

  chipText: {
    color: colors.primary,
    fontWeight: '700',
  },
});
