import { create } from 'zustand';

/**
 * Count of in-flight requests on clients made with progress on (createAppApiClient's
 * default; the sync client turns it off). ApiProgressOverlay shows while `pending > 0`.
 * A counter, not a boolean: overlapping requests must not hide the spinner early.
 */
interface ApiActivityState {
  pending: number;
  begin: () => void;
  end: () => void;
}

export const useApiActivityStore = create<ApiActivityState>(set => ({
  pending: 0,
  begin: () => set(s => ({ pending: s.pending + 1 })),
  end: () => set(s => ({ pending: Math.max(0, s.pending - 1) })),
}));
