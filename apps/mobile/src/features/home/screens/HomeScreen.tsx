import React, { useEffect, useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { AppButton } from '@/core/ui/AppButton';
import { BottomBar, useBottomBarSpace } from '@/core/ui/BottomBar';
import { LogoutDialog } from '@/core/ui/LogoutDialog';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { colors, dimens, spacing } from '@/core/config/theme';
import { useHomeStore } from '../stores/home.store';
import { HomeGreeting, type PartOfDay } from '../components/HomeGreeting';
import { HomeSearchButton } from '../components/HomeSearchButton';
import { StatCardRow } from '../components/StatCardRow';
import { AddPatientBanner } from '../components/AddPatientBanner';
import { ObservationsBanner } from '../components/ObservationsBanner';
import { HomePatientsSection, type HomePatient } from '../components/HomePatientsSection';
import { HOME_TEST_IDS } from '../testIds';

// Sample values until the code track wires them: greeting C4, patients C5-C7,
// banner counts C8, stat cards C12.
const SAMPLE_NAME = 'Payal';
const SAMPLE_PART_OF_DAY: PartOfDay = 'afternoon';
const SAMPLE_PATIENTS_IN_CARE = 18;
const SAMPLE_OUTCOME_PENDING = 20;
const SAMPLE_COMPLETED_VISITS = 10;
const SAMPLE_DUE_COUNT = 5;
const SAMPLE_DUE_PATIENT_COUNT = 3;
const SAMPLE_PATIENTS: HomePatient[] = [
  {
    id: 'sample-1',
    name: 'Priya Jadhav',
    openmrsId: 'ID-987653',
    age: 28,
    bedNumber: '52',
    stage: 1,
    observation: { kind: 'dueNow' },
    ring: { value: 5, tone: 'due' },
  },
  {
    id: 'sample-2',
    name: 'Asha Patil',
    openmrsId: 'ID-987654',
    age: 25,
    bedNumber: '14',
    stage: 1,
    observation: { kind: 'inMinutes', minutes: 15 },
    ring: { value: 3, tone: 'soon' },
  },
];

/**
 * The Home screen (Figma 1:23472), drawn with sample values until the code
 * track wires them. Its mount effect is the database bootstrap trigger
 * (ARCHITECTURE_RULES §6), which also starts the first download; the
 * bootstrap store stops a remount starting it twice.
 */
type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const pick = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;
  const bottomBarSpace = useBottomBarSpace();
  const logout = useAuthStore((s) => s.logout);

  const providerUuid = useAuthStore((s) => s.userUuid);
  const initialiseDb = useDbBootstrapStore((s) => s.initialise);
  const phase = useDbBootstrapStore((s) => s.phase);
  // The legacy's first-sync dialog keeps logout out of reach (HomeActivity.java:605-613).
  const firstSyncRunning = phase === 'preparing' || phase === 'hydrating';
  const syncNow = useHomeStore((s) => s.syncNow);
  const [askingLogout, setAskingLogout] = useState(false);

  useEffect(() => {
    void initialiseDb(providerUuid);
  }, [initialiseDb, providerUuid]);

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
          <HomeGreeting name={SAMPLE_NAME} partOfDay={SAMPLE_PART_OF_DAY} />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.searchBlock}
          style={{ marginTop: pick(dimens.homeGreetingGap) }}
        >
          <HomeSearchButton />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.statsBlock}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          <StatCardRow
            patientsInCare={SAMPLE_PATIENTS_IN_CARE}
            outcomePending={SAMPLE_OUTCOME_PENDING}
            completedVisits={SAMPLE_COMPLETED_VISITS}
          />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.addPatientBlock}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          <AddPatientBanner />
        </View>
        <View
          testID={HOME_TEST_IDS.screen.observationsBlock}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          <ObservationsBanner dueCount={SAMPLE_DUE_COUNT} patientCount={SAMPLE_DUE_PATIENT_COUNT} />
        </View>
        {SAMPLE_PATIENTS.length > 0 && (
          <View
            testID={HOME_TEST_IDS.screen.patientsBlock}
            style={{ marginTop: pick(dimens.homePatientsTop) }}
          >
            <HomePatientsSection patients={SAMPLE_PATIENTS} />
          </View>
        )}

        <View
          testID={HOME_TEST_IDS.screen.tempActions}
          style={{ marginTop: pick(dimens.homeSectionGap) }}
        >
          <View>
            <AppButton
              label={t('home.logout')}
              onPress={() => setAskingLogout(true)}
              variant="destructive"
              disabled={firstSyncRunning}
            />
          </View>

          <View style={styles.btn}>
            <AppButton label={t('home.sync')} onPress={syncNow} variant="outline" />
          </View>

          {/* TEMPORARY entry to Search Patient. The search box above replaces it in C1. */}
          <AppButton
            label={t('home.searchPatients')}
            onPress={() => navigation.navigate('SearchPatient')}
            variant="outline"
            style={styles.btn}
          />

          {/* The legacy flow is Add Patient → Privacy Notice consent →
              registration. The consent step is SKIPPED for now (settled
              2026-11-23): that screen is getting consent work of its own,
              being built elsewhere, so registration is entered straight from
              here. The screen and its route stay in place - restoring the step
              is this one destination changing back. */}
          <AppButton
            label={t('home.addPatient')}
            onPress={() => navigation.navigate('AddPatientPersonal')}
            style={styles.btn}
          />
        </View>
      </ScrollView>

      {/* After the ScrollView, never inside it: the bar is pinned to this full-screen View,
          and as the later sibling Android draws it over the cards and their shadows. */}
      <BottomBar active="home" />

      <LogoutDialog
        visible={askingLogout}
        onConfirm={() => {
          setAskingLogout(false); // closed first, so Yes cannot run twice
          void logout();
        }}
        onDismiss={() => setAskingLogout(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.white },
  btn: { marginTop: spacing.md },
});
