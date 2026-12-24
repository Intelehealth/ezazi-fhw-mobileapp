import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { ApiError, failure, success } from '@ezazi/api-client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useDiscardChanges,
  usePublishSection,
  useSaveTheme,
  useUpdateAdminField,
} from '../../../hooks/mutations/useAdminConfigMutations';
import { adminConfigKeys } from '../../../hooks/queries/useAdminConfig';
import {
  findAdminSection,
  type AdminBrandingSection,
  type AdminFieldSection,
} from '../../../modules/admin-actions/admin-sections';
import { adminConfigService } from '../../../services/admin-config.service';
import { showToast } from '../../../services/toast';
import { fieldRow } from '../../fixtures/admin-config';
import type { AdminFieldTab } from '../../../types/admin-config.types';

vi.mock('../../../services/admin-config.service', () => ({
  adminConfigService: {
    updateFlag: vi.fn(),
    updateLabel: vi.fn(),
    publish: vi.fn(),
    saveTheme: vi.fn(),
    discardChanges: vi.fn(),
  },
}));
vi.mock('../../../services/toast', () => ({ showToast: vi.fn() }));

const section = findAdminSection('patient-registration') as AdminFieldSection;
const branding = findAdminSection('white-labelling') as AdminBrandingSection;
const row = fieldRow();
const tabs: AdminFieldTab[] = [
  { key: 'personal', label: 'Personal', fields: [row] },
];

let queryClient: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function cachedRow() {
  return queryClient.getQueryData<AdminFieldTab[]>(
    adminConfigKeys.fields(section.id)
  )?.[0].fields[0];
}

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  /* No query function here: invalidations must not refetch over the cache under test. */
  queryClient.setQueryDefaults(adminConfigKeys.all, { enabled: false });
  queryClient.setQueryData(adminConfigKeys.fields(section.id), tabs);
  vi.mocked(adminConfigService.updateFlag).mockReset();
  vi.mocked(adminConfigService.updateLabel).mockReset();
  vi.mocked(adminConfigService.publish).mockReset();
  vi.mocked(adminConfigService.saveTheme).mockReset();
  vi.mocked(adminConfigService.discardChanges).mockReset();
  vi.mocked(showToast).mockReset();
});

describe('useUpdateAdminField', () => {
  it('renames only the row changed, keeping its title when the new label has no English', async () => {
    const other = fieldRow({ id: 2, key: 'lastName', title: 'Last Name' });
    queryClient.setQueryData(adminConfigKeys.fields(section.id), [
      { key: 'personal', label: 'Personal', fields: [row, other] },
    ]);
    vi.mocked(adminConfigService.updateLabel).mockReturnValue(
      new Promise(() => {}) as never
    );
    const { result } = renderHook(() => useUpdateAdminField(section), {
      wrapper,
    });

    act(() =>
      result.current.mutate({
        row,
        change: { kind: 'label', label: { hi: 'मध्य' } },
      })
    );
    await waitFor(() => expect(cachedRow()?.label).toEqual({ hi: 'मध्य' }));
    expect(cachedRow()?.title).toBe('Middle Name');
    expect(
      queryClient.getQueryData<AdminFieldTab[]>(
        adminConfigKeys.fields(section.id)
      )?.[0].fields[1]
    ).toBe(other);
  });

  it('saves a switch at once and shows it straight away, without a toast', async () => {
    let resolve!: (value: unknown) => void;
    vi.mocked(adminConfigService.updateFlag).mockReturnValue(
      new Promise(r => (resolve = r)) as never
    );
    const { result } = renderHook(() => useUpdateAdminField(section), {
      wrapper,
    });

    act(() =>
      result.current.mutate({
        row,
        change: { kind: 'flag', flag: 'isMandatory', value: true },
      })
    );
    await waitFor(() => expect(cachedRow()?.isMandatory).toBe(true));
    expect(adminConfigService.updateFlag).toHaveBeenCalledWith(
      '/api/pr',
      1,
      'isMandatory',
      true
    );

    act(() => resolve(success({ success: true })));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(showToast).not.toHaveBeenCalled();
  });

  it('puts the switch back and says why when the save fails', async () => {
    vi.mocked(adminConfigService.updateFlag).mockResolvedValue(
      failure(
        new ApiError(
          'api',
          'Can not update enable status for default compulsory field',
          { status: 400 }
        )
      )
    );
    const { result } = renderHook(() => useUpdateAdminField(section), {
      wrapper,
    });

    act(() =>
      result.current.mutate({
        row,
        change: { kind: 'flag', flag: 'isEnabled', value: false },
      })
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(cachedRow()?.isEnabled).toBe(true);
    expect(showToast).toHaveBeenCalledWith(
      'Update Failed',
      'Can not update enable status for default compulsory field',
      'error'
    );
  });

  it('renames a field, keeping its other languages', async () => {
    vi.mocked(adminConfigService.updateLabel).mockResolvedValue(
      success({ success: true })
    );
    const { result } = renderHook(() => useUpdateAdminField(section), {
      wrapper,
    });

    const label = { ...row.label, en: 'Second Name' };
    act(() => result.current.mutate({ row, change: { kind: 'label', label } }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminConfigService.updateLabel).toHaveBeenCalledWith('/api/pr', 1, {
      en: 'Second Name',
      hi: 'मध्य नाम',
    });
    expect(cachedRow()?.title).toBe('Second Name');
  });
});

describe('usePublishSection', () => {
  it("publishes only the section's key and shows the design's toast", async () => {
    vi.mocked(adminConfigService.publish).mockResolvedValue(
      success({ success: true, version: 4, keys: ['screens.registration'] })
    );
    const { result } = renderHook(() => usePublishSection(section), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminConfigService.publish).toHaveBeenCalledWith([
      'screens.registration',
    ]);
    expect(showToast).toHaveBeenCalledWith(
      'Changes Published',
      'Patient Registration changes have been published successfully.',
      'success'
    );
  });

  it("shows the service's message when publishing fails", async () => {
    vi.mocked(adminConfigService.publish).mockResolvedValue(
      failure(
        new ApiError('api', 'There are no any changes to publish', {
          status: 400,
        })
      )
    );
    const { result } = renderHook(() => usePublishSection(section), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showToast).toHaveBeenCalledWith(
      'Publish Failed',
      'There are no any changes to publish',
      'error'
    );
  });

  it('says what failed when the service gives no message', async () => {
    vi.mocked(adminConfigService.publish).mockResolvedValue(
      failure(new ApiError('api', '', { status: 500 }))
    );
    const { result } = renderHook(() => usePublishSection(section), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showToast).toHaveBeenCalledWith(
      'Publish Failed',
      'Patient Registration changes could not be published. Please try again.',
      'error'
    );
  });
});

describe('useSaveTheme', () => {
  it('saves the changes in one call, reads the branding and status again, then says so', async () => {
    vi.mocked(adminConfigService.saveTheme).mockResolvedValue(
      success({ success: true })
    );
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useSaveTheme(branding), { wrapper });

    const logo = new File(['png'], 'logo.png', { type: 'image/png' });
    act(() => result.current.mutate({ primaryColor: '#450094', logo }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminConfigService.saveTheme).toHaveBeenCalledWith({
      primaryColor: '#450094',
      logo,
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminConfigKeys.theme(),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminConfigKeys.status(),
    });
    expect(showToast).toHaveBeenCalledWith(
      'Draft Saved',
      'White Labelling changes have been saved as a draft.',
      'success'
    );
  });

  it('says why when the save fails', async () => {
    vi.mocked(adminConfigService.saveTheme).mockResolvedValue(
      failure(new ApiError('api', 'Forbidden', { status: 403 }))
    );
    const { result } = renderHook(() => useSaveTheme(branding), { wrapper });

    act(() => result.current.mutate({ appName: 'Mamta' }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showToast).toHaveBeenCalledWith('Save Failed', 'Forbidden', 'error');
  });
});

describe('useDiscardChanges, White Labelling', () => {
  it('discards, then reads the branding and status again', async () => {
    vi.mocked(adminConfigService.discardChanges).mockResolvedValue(
      success({ success: true })
    );
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useDiscardChanges(branding), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminConfigService.discardChanges).toHaveBeenCalledWith(
      '/api/themeConfig'
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminConfigKeys.theme(),
    });
    expect(showToast).toHaveBeenCalledWith(
      'Changes Discarded',
      'White Labelling changes have been discarded.',
      'success'
    );
  });

  it('says why when the discard fails', async () => {
    vi.mocked(adminConfigService.discardChanges).mockResolvedValue(
      failure(
        new ApiError('api', 'There are no unpublished changes to discard', {
          status: 400,
        })
      )
    );
    const { result } = renderHook(() => useDiscardChanges(branding), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showToast).toHaveBeenCalledWith(
      'Discard Failed',
      'There are no unpublished changes to discard',
      'error'
    );
  });
});

describe('useDiscardChanges, a field section', () => {
  it('discards the section, then reads its fields and the status again', async () => {
    vi.mocked(adminConfigService.discardChanges).mockResolvedValue(
      success({ success: true })
    );
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => useDiscardChanges(section), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(adminConfigService.discardChanges).toHaveBeenCalledWith('/api/pr');
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminConfigKeys.fields(section.id),
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: adminConfigKeys.status(),
    });
    expect(showToast).toHaveBeenCalledWith(
      'Changes Discarded',
      'Patient Registration changes have been discarded.',
      'success'
    );
  });

  it('says why when the discard fails', async () => {
    vi.mocked(adminConfigService.discardChanges).mockResolvedValue(
      failure(
        new ApiError('api', 'There are no unpublished changes to discard', {
          status: 400,
        })
      )
    );
    const { result } = renderHook(() => useDiscardChanges(section), {
      wrapper,
    });

    act(() => result.current.mutate());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(showToast).toHaveBeenCalledWith(
      'Discard Failed',
      'There are no unpublished changes to discard',
      'error'
    );
  });
});
