import { createContext, useState, type ReactElement, type ReactNode } from 'react';
import type { ResolvedConfig } from '@ezazi/services';
import { usePublishedConfigStore } from './runtime/configStore';

export const PinnedConfigContext = createContext<ResolvedConfig | null>(null);

/**
 * Wrap a form screen: every config hook inside reads the config as it was when the form opened,
 * so a new version never changes fields under the nurse mid-entry (IMPLEMENTATION_PLAN §9).
 */
export function PinnedConfig({ children }: { readonly children: ReactNode }): ReactElement {
  const [pinned] = useState(() => usePublishedConfigStore.getState().config);
  return <PinnedConfigContext.Provider value={pinned}>{children}</PinnedConfigContext.Provider>;
}
