import { create } from 'zustand';

import { syncForeground } from '@/core/sync/syncUtils';

interface HomeState {
  /** Starts a sync and returns at once. Nothing on screen shows it running or ending. */
  syncNow: () => void;
}

/** Home's actions. The screen may not import core/sync; a feature store may. */
export const useHomeStore = create<HomeState>(() => ({
  syncNow: () => {
    void syncForeground();
  },
}));
