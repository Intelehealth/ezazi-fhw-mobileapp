import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { colors, dimens } from '@/core/config/theme';
import { syncNow } from '@/core/session/manualSync';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { ConfirmHandoverDialog } from '../components/ConfirmHandoverDialog';
import { ShiftHeader } from '../components/ShiftHeader';
import { ShiftSearchField } from '../components/ShiftSearchField';
import { ShiftNurseRow } from '../components/ShiftNurseRow';
import { ContinueBar } from '../components/ContinueBar';
import { matchesQuery } from '../domain/shiftSearch';
import { useKeyboardShown } from '../stores/useKeyboardShown';
import { usePatientsByVisit } from '../stores/usePatientsByVisit';
import { useTransferNurses } from '../stores/useTransferNurses';
import { SHIFT_TEST_IDS } from '../testIds';

/**
 * Transfer Patients To: the nurse picks the one health worker who takes the
 * patients. Figma 172:5014. The same frame as End Shift: no app bar, the
 * screen draws its own header under the status bar.
 */

type Props = NativeStackScreenProps<RootStackParamList, 'TransferPatients'>;

export const TransferPatientsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const insets = useSafeAreaInsets();

  const nurses = useTransferNurses();
  // The picked visits, read back by uuid: route params carry ids, never rows (tripwire 9).
  const patients = usePatientsByVisit(route.params.visitUuids);
  const keyboardShown = useKeyboardShown();

  // Screen state, not a form or clinical data: the search text, the pick, the dialog.
  const [query, setQuery] = useState('');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // A search hides cards but keeps the pick. Role and unit lines wait on Arpan's decision.
  const shown = nurses.filter((nurse) => matchesQuery([nurse.name], query));
  const pickedNurse = nurses.find((nurse) => nurse.id === pickedId) ?? null;
  // While the keyboard is open the Continue bar steps aside, so the list keeps its room.
  const showContinue = pickedNurse !== null && !keyboardShown;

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
          <ShiftHeader
            title={t('endShift.transferTitle')}
            subtitle={t('endShift.transferSubtitle')}
            onBack={() => navigation.goBack()}
            onSyncPress={syncNow}
          />

          <ShiftSearchField
            containerStyle={{ marginTop: searchTop }}
            accessibilityLabel={t('endShift.a11y.searchHealthWorkers')}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        {/* "handled": the first tap on a card works while the keyboard is open. */}
        <FlatList
          testID={SHIFT_TEST_IDS.transferPatients.nurseList}
          style={[styles.list, { marginTop: rowGap }]}
          // With no Continue bar and no keyboard, the list itself clears the navigation bar.
          contentContainerStyle={{
            paddingHorizontal: padX,
            paddingBottom: rowGap + (showContinue || keyboardShown ? 0 : insets.bottom),
          }}
          data={shown}
          keyExtractor={(nurse) => nurse.id}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={{ height: rowGap }} />}
          renderItem={({ item }) => (
            <ShiftNurseRow
              testID={SHIFT_TEST_IDS.transferPatients.nurse(item.id)}
              name={item.name}
              checked={pickedId === item.id}
              onToggle={() => togglePicked(item.id)}
            />
          )}
        />

        {showContinue ? <ContinueBar onPress={() => setConfirming(true)} /> : null}
      </KeyboardSafeView>

      {/* No onConfirm: Confirm Handover stays greyed out until the handover is built (plan C11). */}
      {pickedNurse !== null ? (
        <ConfirmHandoverDialog
          visible={confirming}
          nurse={{ name: pickedNurse.name }}
          patients={patients}
          onGoBack={() => setConfirming(false)}
          testID={SHIFT_TEST_IDS.transferPatients.confirmDialog}
        />
      ) : null}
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
