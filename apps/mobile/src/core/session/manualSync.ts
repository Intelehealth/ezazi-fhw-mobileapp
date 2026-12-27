import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { syncForeground } from '@/core/sync/syncUtils';

/**
 * The manual sync behind the app bar's sync icon, on every screen with the bar. Starts
 * a sync and returns at once: nothing on screen shows it running or ending, for now.
 * In core, so the bar (core/ui) and a feature screen can both reach it without
 * importing core/sync.
 */
export function syncNow(): void {
  void syncForeground();
  // A failed first sync runs again; a running or done one is left alone.
  void useDbBootstrapStore.getState().initialise();
}
