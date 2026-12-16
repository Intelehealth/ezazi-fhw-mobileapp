import { create } from 'zustand';

import { ensureSchema, resetSchemaInit } from '@/core/db/init';
import { appStateRepo, userCredentialsRepo, type UserCredentialsRow } from '@/core/db/repositories';
import { transact } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { initialSync } from '@/core/sync/syncUtils';
import { logger } from '@/core/utils/logger';

/**
 * Readiness of the local offline store. `hydrating` is the first download, and
 * `failed` is what a screen will read to say "Something went wrong" (Arpan,
 * 2026-12-11). `preparing` and `hydrating` stop a second run (see initialise).
 */
export type DbPhase = 'idle' | 'preparing' | 'hydrating' | 'ready' | 'failed';

interface DbBootstrapState {
  phase: DbPhase;
  /** Idempotent — safe to call from a screen effect on every mount. */
  initialise: () => Promise<void>;
  /** Logout teardown — forget readiness so the next login re-checks. */
  reset: () => void;
}

// reset() bumps it, so a run it outlived sets no phase and starts nothing.
let latestRun = 0;

/**
 * Drives the post-auth database bootstrap (ARCHITECTURE_RULES §6 "DB lifecycle").
 *
 * Lives in `core/session` rather than a feature because the DB lifecycle spans
 * login → home → logout, and because screens are forbidden from importing
 * `core/db` directly — this store is the legal seam between them. It matches
 * the legacy, where the first sync is driven from Home rather than from Setup
 * (`HomeActivity.java:2242-2248`).
 *
 * A failure is logged and leaves `phase` at 'failed', which the guard below
 * does NOT treat as terminal: the next mount, or Refresh (Arpan, 2026-12-15),
 * runs it again. The legacy's Refresh also pulls from the start cursor.
 */
export const useDbBootstrapStore = create<DbBootstrapState>((set, get) => ({
  phase: 'idle',

  initialise: async () => {
    // Already running, or already done — nothing to do. zustand's set is
    // synchronous, so a second caller in the same tick sees 'preparing'.
    const { phase } = get();
    if (phase === 'preparing' || phase === 'hydrating' || phase === 'ready') return;

    latestRun += 1;
    const run = latestRun;
    const outlived = (): boolean => run !== latestRun; // the session ended during this run
    set({ phase: 'preparing' });

    try {
      await ensureSchema();
      if (outlived()) return;
      await writePendingCredentials();
      if (outlived()) return;

      if (transact((tx) => appStateRepo.hasNeverPulled(tx))) {
        set({ phase: 'hydrating' });
        const landed = await initialSync();
        if (outlived()) return;
        if (!landed) {
          set({ phase: 'failed' }); // initialSync has logged it
          return;
        }
      }
      set({ phase: 'ready' });
    } catch (error: unknown) {
      // Logged here; 'failed' lets a remount or Refresh retry.
      logger.error('[db] bootstrap failed', error);
      if (!outlived()) set({ phase: 'failed' });
    }
  },

  reset: () => {
    // `phase` is the half nothing else can clear — without it the next login
    // sees 'ready' and skips both schema init and the first-sync check.
    latestRun += 1; // a run still going now writes nothing
    resetSchemaInit();
    set({ phase: 'idle' });
  },
}));

/**
 * Moves the row login left in the keystore into the table it belongs in.
 * Login cannot do this itself: the database does not exist until the
 * `ensureSchema()` above has run.
 */
async function writePendingCredentials(): Promise<void> {
  const stashed = await secureStorage.get('pendingCredentials');
  if (!stashed) return;

  const row = JSON.parse(stashed) as UserCredentialsRow;
  transact((tx) => userCredentialsRepo.replaceCurrentUser(row, tx));
  // Only once the row is in. Cleared first, a crash in between would lose it
  // until the next login, and nothing would say so.
  await secureStorage.remove('pendingCredentials');
}
