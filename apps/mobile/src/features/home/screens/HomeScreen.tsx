import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, View, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { BottomBar, useBottomBarSpace } from '@/core/ui/BottomBar';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { colors, dimens } from '@/core/config/theme';
import { HomeGreeting } from '../components/HomeGreeting';
import { HomeSearchButton } from '../components/HomeSearchButton';
import { StatCardRow } from '../components/StatCardRow';
import { AddPatientBanner } from '../components/AddPatientBanner';
import { ObservationsBanner } from '../components/ObservationsBanner';
import { HomePatientsSection } from '../components/HomePatientsSection';
import { ExitAppDialog } from '../components/ExitAppDialog';
import { HOME_TEST_IDS } from '../testIds';
import { usePartOfDay } from '../stores/partOfDay';
import { useHomePatients } from '../stores/useHomePatients';

// What the stat cards count waits on the labour module (plan C12, D1). Until then each one
// shows the app's mark for "no value", as SummaryField and the app bar's time do.
const NO_COUNT = '—';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

/**
 * The Home screen (Figma 1:23472). Its mount effect is the database bootstrap trigger
 * (ARCHITECTURE_RULES §6), which also starts the first download; the bootstrap store
 * stops a remount starting it twice.
 */
export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { isTablet, scale } = useResponsive();
  const pick = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;
  const bottomBarSpace = useBottomBarSpace();

  const providerUuid = useAuthStore((s) => s.userUuid);
  const userName = useAuthStore((s) => s.userName);
  const partOfDay = usePartOfDay();
  // Most urgent first. Null until the first read, which waits for the database: no
  // patients section until then, so it does not flash in and out.
  const patients = useHomePatients() ?? [];
  const initialiseDb = useDbBootstrapStore((s) => s.initialise);
  const [askingExit, setAskingExit] = useState(false);

  useEffect(() => {
    void initialiseDb(providerUuid);
  }, [initialiseDb, providerUuid]);

  // Home is the stack's root, so `navigate` pushes one screen. Never `popTo` from Home: it
  // would replace Home, whose mount effect is the database bootstrap.
  const goToSearch = () => {
    if (!navigation.isFocused()) return; // while a screen opens, a tap would stack another
    navigation.navigate('SearchPatient', { tab: 'OngoingVisits' });
  };

  // The legacy goes Add Patient → Privacy Notice → registration. Consent is SKIPPED for now
  // (settled 2026-11-23); the screen and route stay, so restoring it changes this destination.
  const goToAddPatient = () => {
    if (!navigation.isFocused()) return; // never a second registration step in the stack
    navigation.navigate('AddPatientPersonal');
  };

  // Only while Home is focused: a second quick tap, once Timeline is on top, would hand
  // the open Timeline the other visit (navigate to the focused route's own name reuses it).
  const openTimeline = (visitUuid: string) => {
    if (!navigation.isFocused()) return;
    navigation.navigate('Timeline', { visitUuid });
  };

  // Back asks first, as the legacy (HomeActivity.java:813-818). Focus-gated: the screens above
  // Home stay mounted. Listeners run newest first, so this runs before React Navigation's own.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setAskingExit(true);
        return true; // handled: the app stays open until Yes
      });
      return () => sub.remove();
    }, []),
  );

  return (
    <View style={styles.container}>
      <ScrollView
        testID={HOME_TEST_IDS.screen.scroll}
        contentContainerStyle={{
          paddingHorizontal: pick(dimens.homeScreenPadX),
          paddingTop: pick(dimens.homeGreetingTop),
          // The bar floats over the content: room for it, its (+) and the safe area, then a gap.
          paddingBottom: bottomBarSpace + pick(dimens.homeSectionGap),
        }}
      >
        <View testID={HOME_TEST_IDS.screen.greetingBlock}>
          {/* No stored name: empty, as the legacy (its getChwname defaults to ''). */}
          <HomeGreeting name={userName ?? ''} partOfDay={partOfDay} />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.searchBlock}
          style={{ marginTop: pick(dimens.homeGreetingGap) }}
        >
          <HomeSearchButton onPress={goToSearch} />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.statsBlock}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          <StatCardRow
            patientsInCare={NO_COUNT}
            outcomePending={NO_COUNT}
            completedVisits={NO_COUNT}
          />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.addPatientBlock}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          <AddPatientBanner onPress={goToAddPatient} />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.observationsBlock}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          {/* Nothing is due until the labour module gives Home a ready read (plan D6). */}
          <ObservationsBanner dueCount={0} patientCount={0} />
        </View>
        {patients.length > 0 && (
          <View
            testID={HOME_TEST_IDS.screen.patientsBlock}
            style={{ marginTop: pick(dimens.homePatientsTop) }}
          >
            <HomePatientsSection
              patients={patients}
              onViewAll={goToSearch}
              onPatientPress={openTimeline}
            />
          </View>
        )}
      </ScrollView>

      {/* After the ScrollView, never inside it: the bar is pinned to this full-screen View,
          and as the later sibling Android draws it over the cards and their shadows. */}
      <BottomBar active="home" onPatients={goToSearch} onAddPatient={goToAddPatient} />

      <ExitAppDialog
        visible={askingExit}
        onConfirm={() => {
          setAskingExit(false); // closed first, so it is gone when the app returns
          BackHandler.exitApp(); // to the background, as the legacy moveTaskToBack(true)
        }}
        onDismiss={() => setAskingExit(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
});
