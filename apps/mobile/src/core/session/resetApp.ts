import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { deleteArchive } from '@/core/api/syncArchive.api';
import { deleteConfigDb } from '@/core/config/published/runtime/storage/configDb';
import { teardownDb } from '@/core/db/teardown';
import { stopBatteryGuard } from '@/core/services/batteryGuard/batteryGuard';
import { stopMonitor } from '@/core/services/monitor';
import { deleteAllPhotos } from '@/core/services/photo';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { logger } from '@/core/utils/logger';

import { endProcess } from '../../../modules/ezazi-native';

/**
 * Reset app — the destructive counterpart to logout.
 *
 * Logout follows the legacy and deletes nothing; this is the one action that
 * takes the device back to a fresh install. Arpan, 2026-11-16: *"Reset app ->
 * delete everything -> quit app."* See ARCHITECTURE_RULES §6 "DB lifecycle".
 *
 * The legacy has the same action: Home's menu "Reset app"
 * (`HomeActivity.java:1521-1546`) syncs first, then wipes everything with
 * `clearApplicationUserData` (`:2110-2116`), which also takes every file the
 * app saved; the first-sync zip and the patient photos go here for the same reason.
 */

/**
 * Wipes every store, then quits. It does NOT route anywhere: the app is
 * closing, and on the next launch `bootstrap` finds no setup keys and lands on
 * Setup by itself.
 *
 * Each step is independent, so one failure must not strand the rest — a
 * half-wiped device is worse than either outcome. The state is still reset
 * when a step throws, and on iOS, where there is no way to quit.
 */
export async function resetApp(): Promise<void> {
  // The alarms and the background service stop first, as the legacy's wipe
  // cancels them (HomeActivity.java:2116). One that fails stops nothing else.
  const stops = await Promise.allSettled([
    // One native call that cancels every card alarm and stops the scan service.
    Promise.resolve().then(stopMonitor),
    stopBatteryGuard(),
  ]);
  for (const stop of stops) {
    if (stop.status === 'rejected') logger.warn('[reset] a task did not stop', stop.reason);
  }

  // Settled, not all: AsyncStorage.clear() rejecting must not leave the
  // keystore holding a working server credential.
  const results = await Promise.allSettled([
    secureStorage.clearAll(),
    teardownDb(),
    // config.db outlives logout by design, but not a reset: config belongs to the deployment
    // (ADR-0003, DB_CONVENTIONS section 10).
    deleteConfigDb(),
    AsyncStorage.clear(),
    Promise.resolve().then(deleteArchive), // the first-sync zip, if one was left
    Promise.resolve().then(deleteAllPhotos), // patient photos, and the picker's copies
  ]);

  for (const result of results) {
    // Console-only. Nothing surfaces this — the app is about to close.
    if (result.status === 'rejected') logger.warn('[reset] a store did not clear', result.reason);
  }

  useDbBootstrapStore.getState().reset();
  // needsSetup, not needsLogin: the setup keys are gone, so this device is no
  // longer set up. Seen only on iOS, where the process does not end.
  useAuthStore.setState({ status: 'needsSetup', userUuid: null, role: null });

  // Android only — iOS has no API for this, and Apple rejects apps that fake
  // it. There the wipe stands and the user closes the app themselves.
  if (Platform.OS === 'android') await endProcess(); // as the legacy's clearApplicationUserData
}
