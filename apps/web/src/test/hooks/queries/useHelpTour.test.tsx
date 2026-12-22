import { type ReactNode } from 'react';
import type { AppConfig } from '@ezazi/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { ApiError, failure, success } from '@ezazi/api-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useHelpTour } from '../../../hooks/queries/useHelpTour';
import { configService } from '../../../services/config.service';

vi.mock('../../../services/config.service', () => ({
  configService: { getPublishedConfig: vi.fn() },
}));

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retryDelay: 0 } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const config = (helpTourConfig: string) =>
  ({
    themeConfig: [{ key: 'helpTourConfig', value: helpTourConfig }],
  }) as unknown as AppConfig;

beforeEach(() => {
  vi.mocked(configService.getPublishedConfig).mockReset();
});

describe('useHelpTour', () => {
  it('reads the published help tour as steps', async () => {
    vi.mocked(configService.getPublishedConfig).mockResolvedValue(
      success(
        config('[{"content":"Welcome"},{"target":"#x","content":"Here"}]')
      )
    );
    const { result } = renderHook(() => useHelpTour(), { wrapper });
    await waitFor(() =>
      expect(result.current.data).toEqual([
        { content: 'Welcome' },
        { target: '#x', content: 'Here' },
      ])
    );
  });

  it('fails when nothing is published', async () => {
    vi.mocked(configService.getPublishedConfig).mockResolvedValue(
      failure(new ApiError('api', 'There are no any published config'))
    );
    const { result } = renderHook(() => useHelpTour(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('does not download the config until enabled', () => {
    renderHook(() => useHelpTour({ enabled: false }), { wrapper });
    expect(configService.getPublishedConfig).not.toHaveBeenCalled();
  });
});
