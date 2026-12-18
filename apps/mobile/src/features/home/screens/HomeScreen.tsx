import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { useCardWakeLog } from '@/core/services/monitor';
import { AppButton } from '@/core/ui/AppButton';
import { Text } from '@/core/ui/Text';
import { colors, radii, spacing, typography } from '@/core/config/theme';
import { useHomeStore } from '../stores/home.store';
import { LogoutDialog } from '../components/LogoutDialog';

/**
 * Placeholder Home until the Home sprint. Its mount effect is the database
 * bootstrap trigger (ARCHITECTURE_RULES §6), which also starts the first
 * download; the bootstrap store stops a remount starting it twice.
 */
type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { t } = useTranslation();
  const logout = useAuthStore((s) => s.logout);
  // Dev builds only (PR #17 review): internal alarm lines in English are not for nurses.
  const showWakeLog = __DEV__;
  const wakeLog = useCardWakeLog(showWakeLog);

  const providerUuid = useAuthStore((s) => s.userUuid);
  const initialiseDb = useDbBootstrapStore((s) => s.initialise);
  const phase = useDbBootstrapStore((s) => s.phase);
  // The legacy's first-sync dialog keeps logout out of reach (HomeActivity.java:605-613).
  const firstSyncRunning = phase === 'preparing' || phase === 'hydrating';
  const syncNow = useHomeStore((s) => s.syncNow);
  const [askingLogout, setAskingLogout] = useState(false);
  const devVisitUuid = useDbBootstrapStore((s) => s.devVisitUuid);
  const startDevVisit = useDbBootstrapStore((s) => s.startDevVisit);

  const openLiveDevVisit = async () => {
    const visitUuid = await startDevVisit();
    if (visitUuid) navigation.navigate('Timeline', { visitUuid });
  };

  useEffect(() => {
    void initialiseDb(providerUuid);
  }, [initialiseDb, providerUuid]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('home.title')}</Text>
      <Text style={styles.note}>{t('home.note')}</Text>
      {/* Temporary dev indicator for the card-alarm device runs: the last wake-ups and how late each was. */}
      {showWakeLog && (
        <View style={styles.monitorBadge}>
          {wakeLog.length === 0 ? (
            <Text style={styles.monitorText}>Card alarm: no wake-up yet</Text>
          ) : (
            wakeLog.map((line) => (
              <Text key={line} style={styles.monitorText}>
                {line}
              </Text>
            ))
          )}
        </View>
      )}
      <View style={styles.btn}>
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

      {/* TEMPORARY entry to Search Patient. The bottom nav bar replaces it. */}
      <AppButton
        label={t('home.searchPatients')}
        onPress={() => navigation.navigate('SearchPatient')}
        variant="outline"
        style={styles.pinToBottom}
      />

      {/* Development builds with EXPO_PUBLIC_DEV_SEED only: the fake patient's timeline, and the
          live test visit (its first card as Android writes it; the card engine runs it from there). */}
      {devVisitUuid && (
        <>
          <View style={styles.btn}>
            <AppButton
              label={t('home.devTimeline')}
              onPress={() => navigation.navigate('Timeline', { visitUuid: devVisitUuid })}
              variant="secondary"
            />
          </View>
          <View style={styles.btn}>
            <AppButton label={t('home.devStartVisit')} onPress={() => void openLiveDevVisit()} variant="secondary" />
          </View>
        </>
      )}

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
  container: { flex: 1, padding: spacing.lg, backgroundColor: colors.bg },
  title: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.md },
  note: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.lg },
  monitorBadge: {
    backgroundColor: colors.inputBg,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  monitorText: { ...typography.caption, color: colors.textSecondary },
  btn: { marginTop: spacing.md },
  pinToBottom: { marginTop: 'auto' }, // the bottom pair starts here
});
