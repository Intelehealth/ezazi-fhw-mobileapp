import { create } from 'zustand';
import { resetApp } from '@/core/session/resetApp';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { hasPendingPush, pushBeforeReset } from '@/core/sync/syncUtils';

/** Which Reset app dialog shows (Figma "Reset and end shift flow"), or none. */
export type ResetStatus = 'idle' | 'asking' | 'syncing' | 'synced' | 'syncFailed' | 'nothingToSync';

interface ResetAppState {
  status: ResetStatus;
  /** 0 to 1 while syncing: half once the rows are sent, full once the photos are too. */
  progress: number;
  /** True once Exit App was tapped: the wipe runs, then the app ends. */
  exiting: boolean;
  startReset: () => Promise<void>;
  syncAndExit: () => Promise<void>;
  exitApp: () => Promise<void>;
  dismiss: () => void;
}

// A second Sync & Exit or Retry Sync tap while a run is under way does nothing.
let syncRunning = false;

/**
 * Reset app: ask, sync what is waiting, then Exit App deletes everything and ends the app
 * (Arpan, 2026-11-16 and 2026-12-29). Offline or a failure deletes nothing; nothing waiting skips
 * the sync.
 */
export const useResetAppStore = create<ResetAppState>((set, get) => ({
  status: 'idle',
  progress: 0,
  exiting: false,

  startReset: async () => {
    // Its dialog was closed during a sync that still runs: show that sync again.
    if (syncRunning) {
      set({ status: 'syncing' });
      return;
    }
    set({ status: 'asking', progress: 0, exiting: false });
  },

  syncAndExit: async () => {
    if (syncRunning) return;
    syncRunning = true;
    try {
      const online = await hasInternet();
      const waiting = await hasPendingPush();
      // Go Back closed Reset App? while these ran: it stays closed.
      if (get().status === 'idle') return;
      // Offline: no reset, whatever waits (Arpan, 2026-12-09).
      if (!online) {
        set({ status: 'syncFailed' });
        return;
      }
      if (!waiting) {
        set({ status: 'nothingToSync' });
        return;
      }
      set({ status: 'syncing', progress: 0 });
      const sent = await pushBeforeReset(() => set({ progress: 0.5 }));
      // The ✕ closed the dialog during the sync: it ran to its end, but nothing more shows.
      if (get().status !== 'syncing') return;
      // Any failure: no reset (Arpan, 2026-12-11).
      set(sent ? { status: 'synced', progress: 1 } : { status: 'syncFailed' });
    } finally {
      syncRunning = false;
    }
  },

  exitApp: async () => {
    if (get().exiting) return;
    set({ exiting: true });
    await resetApp();
    set({ status: 'idle', exiting: false }); // reached only on iOS: Android's process ends first
  },

  dismiss: () => {
    if (!get().exiting) set({ status: 'idle' });
  },
}));
