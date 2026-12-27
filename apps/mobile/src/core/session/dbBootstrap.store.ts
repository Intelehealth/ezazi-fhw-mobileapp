import { create } from 'zustand';

import { env } from '@/core/config/env';
import { ensureSchema, resetSchemaInit } from '@/core/db/init';
import { appStateRepo, userCredentialsRepo, type UserCredentialsRow } from '@/core/db/repositories';
import { transact } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { initialSync } from '@/core/sync/syncUtils';
import { runDevSeed, runDevVisitStart } from '@/core/db/seeds';
import { scanAndRearm } from '@/core/services/monitor/cardScheduler';
import { logger } from '@/core/utils/logger';

import { readWriterIdentity } from './writerIdentity';

/**
 * Readiness of the local offline store. `hydrating` is the first download, and
 * `failed` is what a screen will read to say "Something went wrong" (Arpan,
 * 2026-12-11). `preparing` and `hydrating` stop a second run (see initialise).
 */
export type DbPhase = 'idle' | 'preparing' | 'hydrating' | 'ready' | 'failed';

interface DbBootstrapState {
  phase: DbPhase;
  /** The fake patient's visit, set only when the dev seed ran (EXPO_PUBLIC_DEV_SEED). */
  devVisitUuid: string | null;
  /** Idempotent — safe to call from a screen effect on every mount. */
  initialise: (providerUuid?: string | null) => Promise<void>;
  /**
   * Dev seed builds only: starts Stage 1 (once) on the live test visit as the logged-in writer;
   * its uuid, or null when logged out or on failure.
   */
  startDevVisit: () => Promise<string | null>;
  /** Logout teardown — forget readiness so the next login rebuilds from scratch. */
  reset: () => void;
}

/** A failed dev seed is logged and never blocks the real database from being ready. */
function seedQuietly(providerUuid: string): string | null {
  try {
    return runDevSeed(providerUuid);
  } catch (error: unknown) {
    logger.error('[db] dev seed failed', error);
    return null;
  }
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
 * does NOT treat as terminal: the next mount, or the app bar's sync icon (Arpan, 2026-12-15),
 * runs it again. The legacy's Refresh also pulls from the start cursor.
 */
export const useDbBootstrapStore = create<DbBootstrapState>((set, get) => ({
  phase: 'idle',
  devVisitUuid: null,

  initialise: async (providerUuid) => {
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
      const devVisitUuid = env.DEV_SEED && providerUuid ? seedQuietly(providerUuid) : null;
      set({ phase: 'ready', devVisitUuid });
      // The login scan may have run before this database existed: arm the card alarm for its visits.
      void scanAndRearm('visitStart');
    } catch (error: unknown) {
      // Logged here; 'failed' lets a remount or the app bar's sync icon retry.
      logger.error('[db] bootstrap failed', error);
      if (!outlived()) set({ phase: 'failed' });
    }
  },

  startDevVisit: async () => {
    if (!env.DEV_SEED) return null;
    try {
      const writer = await readWriterIdentity();
      if (!writer) return null;
      await ensureSchema();
      const visitUuid = runDevVisitStart(writer);
      void scanAndRearm('visitStart');
      return visitUuid;
    } catch (error: unknown) {
      logger.error('[db] dev visit start failed', error);
      return null;
    }
  },

  reset: () => {
    // `phase` is the half nothing else can clear — without it the next login
    // sees 'ready' and skips both schema init and the first-sync check.
    latestRun += 1; // a run still going now writes nothing
    resetSchemaInit();
    set({ phase: 'idle', devVisitUuid: null });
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
