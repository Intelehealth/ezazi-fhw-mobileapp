import { create } from 'zustand';

import { ensureSchema, resetSchemaInit } from '@/core/db/init';
import { userCredentialsRepo, type UserCredentialsRow } from '@/core/db/repositories';
import { transact } from '@/core/db/tx';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { logger } from '@/core/utils/logger';

/**
 * Readiness of the local offline store.
 *
 * `preparing` is the re-entrancy guard — Home's effect runs on every mount,
 * and zustand's set is synchronous, so a second caller in the same tick sees
 * it and returns.
 *
 * There is no sync phase: the module was removed 2026-12-02 and is being
 * rebuilt. `hydrating` comes back with the first sync (SYNC_PLAN.md 10.2),
 * which is also what restores the reason that guard matters.
 */
export type DbPhase = 'idle' | 'preparing' | 'ready' | 'failed';

interface DbBootstrapState {
  phase: DbPhase;
  /** Idempotent — safe to call from a screen effect on every mount. */
  initialise: () => Promise<void>;
  /** Logout teardown — forget readiness so the next login re-checks. */
  reset: () => void;
}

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
 * does NOT treat as terminal — the next mount retries. That is also the only
 * retry there is, and the legacy is no better: its failure dialog's OK button
 * calls `finish()`.
 */
export const useDbBootstrapStore = create<DbBootstrapState>((set, get) => ({
  phase: 'idle',

  initialise: async () => {
    // Already running, or already done — nothing to do. zustand's set is
    // synchronous, so a second caller in the same tick sees 'preparing'.
    const { phase } = get();
    if (phase === 'preparing' || phase === 'ready') return;

    set({ phase: 'preparing' });

    try {
      await ensureSchema();
      await writePendingCredentials();

      // The first sync ran here, gated on appStateRepo.hasNeverPulled. It went
      // with the sync module; SYNC_PLAN.md 10.2 wires it back as initialSync().
      // Reaching 'ready' without it is deliberate — the app runs with no sync.
      set({ phase: 'ready' });
    } catch (error: unknown) {
      // Console-only. Nothing surfaces this to the user by design — the Toast
      // is success-only for now, and a failure retries on the next mount.
      logger.error('[db] bootstrap failed', error);
      set({ phase: 'failed' });
    }
  },

  reset: () => {
    // `phase` is the half nothing else can clear — without it the next login
    // sees 'ready' and skips both schema init and the first-sync check.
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
