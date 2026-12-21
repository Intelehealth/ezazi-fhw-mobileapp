import { create } from 'zustand';

import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { syncForeground } from '@/core/sync/syncUtils';

interface HomeState {
  /** Starts a sync and returns at once. Nothing on screen shows it running or ending. */
  syncNow: () => void;
}

/** Home's actions. The screen may not import core/sync; a feature store may. */
export const useHomeStore = create<HomeState>(() => ({
  syncNow: () => {
    void syncForeground();
    // A failed first sync runs again; a running or done one is left alone.
    void useDbBootstrapStore.getState().initialise();
  },
}));
