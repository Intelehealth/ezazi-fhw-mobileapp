import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { useMonitorTickCount, useBackboneStatus } from '@/core/services/monitor';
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
  const monitorTicks = useMonitorTickCount();
  const backbone = useBackboneStatus();

  const initialiseDb = useDbBootstrapStore((s) => s.initialise);
  const phase = useDbBootstrapStore((s) => s.phase);
  // The legacy's first-sync dialog keeps logout out of reach (HomeActivity.java:605-613).
  const firstSyncRunning = phase === 'preparing' || phase === 'hydrating';
  const syncNow = useHomeStore((s) => s.syncNow);
  const [askingLogout, setAskingLogout] = useState(false);

  useEffect(() => {
    void initialiseDb();
  }, [initialiseDb]);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t('home.title')}</Text>
      <Text style={styles.note}>{t('home.note')}</Text>
      {/* Temporary dev indicator for the background-monitor soak test — remove once the notification alone is trusted. */}
      <View style={styles.monitorBadge}>
        <Text style={styles.monitorText}>Heartbeat (foreground only): tick {monitorTicks}</Text>
        <Text style={styles.monitorText}>
          Backbone (survives backgrounding): tick {backbone.tickCount}
          {backbone.lastTickAt ? ` · ${backbone.lastTickAt}` : ''}
        </Text>
      </View>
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
