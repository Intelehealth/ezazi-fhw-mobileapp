import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { ShiftHeader } from '../components/ShiftHeader';
import { ShiftSearchField } from '../components/ShiftSearchField';
import { ShiftNurseRow } from '../components/ShiftNurseRow';
import { ContinueBar } from '../components/ContinueBar';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * Transfer Patients To: the nurse picks the one health worker who takes the
 * patients. Figma 172:5014. The same frame as End Shift: no app bar, the
 * screen draws its own header under the status bar.
 */

// Sample until C10.5 reads the other nurses in this ward.
const SAMPLE_NURSES = [
  { id: 'sample-1', name: 'Asha Thapa', role: 'Staff Nurse', unit: 'Maternity Unit' },
  { id: 'sample-2', name: 'Sunita Rai', role: 'Staff Nurse', unit: 'Maternity Unit' },
];

type Props = NativeStackScreenProps<RootStackParamList, 'TransferPatients'>;

export const TransferPatientsScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const insets = useSafeAreaInsets();

  const nurses = SAMPLE_NURSES;

  // The id of the picked nurse, or null. Screen state, not a form or clinical data.
  const [pickedId, setPickedId] = useState<string | null>(null);

  // One pick only, like the legacy: tapping another nurse moves the pick there;
  // tapping the picked nurse again clears it.
  const togglePicked = (id: string) => setPickedId((current) => (current === id ? null : id));

  const padX = isTablet ? scale(dimens.shiftPadX.tablet) : dimens.shiftPadX.phone;
  const headerTop = isTablet ? scale(dimens.shiftHeaderTop.tablet) : dimens.shiftHeaderTop.phone;
  const searchTop = isTablet ? scale(dimens.shiftSearchTop.tablet) : dimens.shiftSearchTop.phone;
  const rowGap = isTablet ? scale(dimens.shiftRowGap.tablet) : dimens.shiftRowGap.phone;

  return (
    <View
      testID={SHIFT_TEST_IDS.transferPatients.screen}
      style={[styles.screen, { paddingTop: insets.top + headerTop }]}
    >
      {/* Edge-to-edge: the window does not shrink for the keyboard, so this lifts the list and Continue above it. */}
      <KeyboardSafeView style={{ flex: 1 }}>
        <View testID={SHIFT_TEST_IDS.transferPatients.top} style={{ paddingHorizontal: padX }}>
          {/* No sync button yet (C10.7 wires it). */}
          <ShiftHeader
            title={t('endShift.transferTitle')}
            subtitle={t('endShift.transferSubtitle')}
            onBack={() => navigation.goBack()}
          />

          {/* Uncontrolled: it filters nothing yet (C10.6 wires search). */}
          <ShiftSearchField
            containerStyle={{ marginTop: searchTop }}
            accessibilityLabel={t('endShift.a11y.searchHealthWorkers')}
          />
        </View>

        {/* "handled": the first tap on a card works while the keyboard is open. */}
        <FlatList
          testID={SHIFT_TEST_IDS.transferPatients.nurseList}
          style={[styles.list, { marginTop: rowGap }]}
          // With no Continue bar, the list itself keeps its last card clear of the navigation bar.
          contentContainerStyle={{
            paddingHorizontal: padX,
            paddingBottom: rowGap + (pickedId !== null ? 0 : insets.bottom),
          }}
          data={nurses}
          keyExtractor={(nurse) => nurse.id}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: rowGap }} />}
          renderItem={({ item }) => (
            <ShiftNurseRow
              testID={SHIFT_TEST_IDS.transferPatients.nurse(item.id)}
              name={item.name}
              role={item.role}
              unit={item.unit}
              checked={pickedId === item.id}
              onToggle={() => togglePicked(item.id)}
            />
          )}
        />

        {pickedId !== null ? (
          // Does nothing yet: C11.1 opens the Confirm Patient Handover modal (U13).
          <ContinueBar onPress={() => {}} />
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
});
