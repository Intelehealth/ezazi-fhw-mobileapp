import { create } from 'zustand';

import { i18n } from '@/core/i18n';
import { resetApp } from '@/core/session/resetApp';
import { hasInternet } from '@/core/sync/networkConnectivityManager';
import { pushBeforeReset } from '@/core/sync/syncUtils';
import { showToast } from '@/core/utils/toast';

/** What the screen shows during Reset app, or why it did not reset. */
export type ResetStatus =
  'idle' | 'offline' | 'sending' | 'sendFailed' | 'confirming' | 'resetting';

interface ResetAppState {
  status: ResetStatus;
  startReset: () => Promise<void>;
  confirmReset: () => Promise<void>;
  dismiss: () => void;
}

/** Reset app, as the legacy's Home menu item (HomeActivity.java:1521-1546). */
export const useResetAppStore = create<ResetAppState>((set) => ({
  status: 'idle',

  startReset: async () => {
    if (!(await hasInternet())) {
      set({ status: 'offline' });
      return;
    }
    set({ status: 'sending' });
    if (!(await pushBeforeReset())) {
      set({ status: 'sendFailed' }); // any failure: no reset (Arpan, 2026-12-11)
      return;
    }
    set({ status: 'confirming' }); // the legacy asks after the sync
  },

  confirmReset: async () => {
    set({ status: 'resetting' });
    showToast(i18n.t('resetApp.done'), 'long'); // the legacy toasts long, then wipes
    await resetApp();
    set({ status: 'idle' }); // reached only on iOS: Android's process ends first
  },

  dismiss: () => set({ status: 'idle' }),
}));
