import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { ApiError, failure, success } from '@ezazi/api-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useAdminFields,
  useConfigStatus,
  useThemeConfig,
} from '../../../hooks/queries/useAdminConfig';
import {
  findAdminSection,
  type AdminFieldSection,
} from '../../../modules/admin-actions/admin-sections';
import { adminConfigService } from '../../../services/admin-config.service';
import { toAdminFieldTabs } from '../../../utils/admin-fields';
import { configStatus } from '../../fixtures/admin-config';

vi.mock('../../../services/admin-config.service', () => ({
  adminConfigService: {
    getStatus: vi.fn(),
    getFields: vi.fn(),
    getThemeConfig: vi.fn(),
  },
}));
vi.mock('../../../utils/admin-fields', () => ({
  toAdminFieldTabs: vi.fn(() => [{ key: 'personal', fields: [] }]),
}));

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const forbidden = () =>
  failure(new ApiError('api', 'Forbidden', { status: 403 }));

beforeEach(() => {
  vi.mocked(adminConfigService.getStatus).mockReset();
  vi.mocked(adminConfigService.getFields).mockReset();
  vi.mocked(adminConfigService.getThemeConfig).mockReset();
});

describe('useConfigStatus', () => {
  it('reads every section’s publish status', async () => {
    const status = configStatus();
    vi.mocked(adminConfigService.getStatus).mockResolvedValue(success(status));
    const { result } = renderHook(() => useConfigStatus(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(status));
  });

  it('fails with the service’s error', async () => {
    vi.mocked(adminConfigService.getStatus).mockResolvedValue(forbidden());
    const { result } = renderHook(() => useConfigStatus(), { wrapper });
    await waitFor(() =>
      expect(result.current.error?.message).toBe('Forbidden')
    );
  });
});

describe('useAdminFields', () => {
  const section = findAdminSection('stage-3') as AdminFieldSection;

  it('reads a section’s fields from its API and groups them into tabs', async () => {
    vi.mocked(adminConfigService.getFields).mockResolvedValue(success([]));
    const { result } = renderHook(() => useAdminFields(section), { wrapper });
    await waitFor(() =>
      expect(result.current.data).toEqual([{ key: 'personal', fields: [] }])
    );
    expect(adminConfigService.getFields).toHaveBeenCalledWith(section.apiBase);
    expect(toAdminFieldTabs).toHaveBeenCalledWith(section.source, []);
  });

  it('fails with the service’s error', async () => {
    vi.mocked(adminConfigService.getFields).mockResolvedValue(forbidden());
    const { result } = renderHook(() => useAdminFields(section), { wrapper });
    await waitFor(() =>
      expect(result.current.error?.message).toBe('Forbidden')
    );
  });
});

describe('useThemeConfig', () => {
  it('reads the White Labelling keys out of the branding', async () => {
    vi.mocked(adminConfigService.getThemeConfig).mockResolvedValue(
      success([
        { key: 'appName', value: 'Mamta' },
        { key: 'primaryColor', value: '#450094' },
      ])
    );
    const { result } = renderHook(() => useThemeConfig(), { wrapper });
    await waitFor(() =>
      expect(result.current.data).toMatchObject({
        appName: 'Mamta',
        primaryColor: '#450094',
      })
    );
  });

  it('fails with the service’s error', async () => {
    vi.mocked(adminConfigService.getThemeConfig).mockResolvedValue(forbidden());
    const { result } = renderHook(() => useThemeConfig(), { wrapper });
    await waitFor(() =>
      expect(result.current.error?.message).toBe('Forbidden')
    );
  });
});
