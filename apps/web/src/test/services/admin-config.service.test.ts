import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminConfigService } from '../../services/admin-config.service';
import { configHttpClient } from '../../services/http';

vi.mock('../../services/http', () => ({
  configHttpClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

beforeEach(() => {
  vi.mocked(configHttpClient.get).mockReset();
  vi.mocked(configHttpClient.post).mockReset();
  vi.mocked(configHttpClient.put).mockReset();
});

describe('adminConfigService', () => {
  it('reads the publish status', async () => {
    vi.mocked(configHttpClient.get).mockResolvedValue({
      data: { latest: null, keys: [] },
    });
    expect(await adminConfigService.getStatus()).toEqual({
      ok: true,
      data: { latest: null, keys: [] },
    });
    expect(configHttpClient.get).toHaveBeenCalledWith('/api/config/status');
  });

  it('publishes only the given keys', async () => {
    vi.mocked(configHttpClient.post).mockResolvedValue({
      data: { success: true, version: 4, keys: ['screens.stage3'] },
    });
    const result = await adminConfigService.publish(['screens.stage3']);
    expect(result.ok && result.data.version).toBe(4);
    expect(configHttpClient.post).toHaveBeenCalledWith('/api/config/publish', {
      keys: ['screens.stage3'],
    });
  });

  it.each([
    ['isEnabled', '/api/pr/updateIsEnabled/7', { isEnabled: false }],
    ['isMandatory', '/api/pr/updateIsMandatory/7', { isMandatory: false }],
    ['isEditable', '/api/pr/updateIsEditable/7', { isEditable: false }],
  ] as const)('sends %s to its own endpoint', async (flag, url, body) => {
    vi.mocked(configHttpClient.put).mockResolvedValue({
      data: { success: true },
    });
    await adminConfigService.updateFlag('/api/pr', 7, flag, false);
    expect(configHttpClient.put).toHaveBeenCalledWith(url, body);
  });

  it('sends the whole label', async () => {
    vi.mocked(configHttpClient.put).mockResolvedValue({
      data: { success: true },
    });
    await adminConfigService.updateLabel('/api/stage4', 3, {
      en: 'Pulse',
      hi: 'नाड़ी',
    });
    expect(configHttpClient.put).toHaveBeenCalledWith(
      '/api/stage4/updateLabel/3',
      {
        label: { en: 'Pulse', hi: 'नाड़ी' },
      }
    );
  });

  it('reads the branding keys out of the themeConfig envelope', async () => {
    vi.mocked(configHttpClient.get).mockResolvedValue({
      data: { themeConfig: [{ key: 'appName', value: 'Ezazi' }] },
    });
    expect(await adminConfigService.getThemeConfig()).toEqual({
      ok: true,
      data: [{ key: 'appName', value: 'Ezazi' }],
    });
    expect(configHttpClient.get).toHaveBeenCalledWith('/api/themeConfig/all');
  });

  it('saves the changed branding keys and logos in one multipart request', async () => {
    vi.mocked(configHttpClient.put).mockResolvedValue({
      data: { success: true },
    });
    const logo = new File(['png'], 'logo.png', { type: 'image/png' });
    await adminConfigService.saveTheme({
      primaryColor: '#450094',
      helpTourConfig: '[]',
      logo,
    });
    const [url, form] = vi.mocked(configHttpClient.put).mock.calls[0];
    expect(url).toBe('/api/themeConfig/save');
    expect([...(form as FormData).keys()]).toEqual([
      'primaryColor',
      'helpTourConfig',
      'logo',
    ]);
    expect((form as FormData).get('primaryColor')).toBe('#450094');
    expect((form as FormData).get('logo')).toBeInstanceOf(File);
  });

  it('discards the unpublished branding changes', async () => {
    vi.mocked(configHttpClient.post).mockResolvedValue({
      data: { success: true },
    });
    expect(
      (await adminConfigService.discardChanges('/api/themeConfig')).ok
    ).toBe(true);
    expect(configHttpClient.post).toHaveBeenCalledWith(
      '/api/themeConfig/discardChanges'
    );
  });

  it("discards a field section's changes at its own API", async () => {
    vi.mocked(configHttpClient.post).mockResolvedValue({
      data: { success: true },
    });
    expect((await adminConfigService.discardChanges('/api/stage3')).ok).toBe(
      true
    );
    expect(configHttpClient.post).toHaveBeenCalledWith(
      '/api/stage3/discardChanges'
    );
  });

  it.each([
    ['fields', () => adminConfigService.getFields('/api/pr')],
    ['theme', () => adminConfigService.getThemeConfig()],
  ] as const)(
    'passes on the error when reading the %s fails',
    async (_name, request) => {
      vi.mocked(configHttpClient.get).mockRejectedValue(
        new Error('Network Error')
      );
      const result = await request();
      expect(result.ok).toBe(false);
    }
  );

  it.each([
    ['status', () => adminConfigService.getStatus(), 'get'],
    ['publish', () => adminConfigService.publish(['themeConfig']), 'post'],
    ['fields', () => adminConfigService.getFields('/api/pr'), 'get'],
    ['theme', () => adminConfigService.getThemeConfig(), 'get'],
  ] as const)(
    "fails, rather than crashing a screen, when %s answers with the web app's own HTML",
    async (_name, request, method) => {
      vi.mocked(configHttpClient[method]).mockResolvedValue({
        data: '<!doctype html><html></html>',
      });
      const result = await request();
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe('UNEXPECTED_RESPONSE');
    }
  );

  it("treats an older service's publish reply, without a version, as unexpected", async () => {
    vi.mocked(configHttpClient.post).mockResolvedValue({
      data: { success: true },
    });
    const result = await adminConfigService.publish(['themeConfig']);
    expect(result.ok).toBe(false);
  });

  it("turns the backend's error envelope into a failure carrying its message", async () => {
    vi.mocked(configHttpClient.post).mockRejectedValue(
      Object.assign(new Error('Request failed'), {
        isAxiosError: true,
        response: {
          status: 400,
          data: {
            error: {
              code: 'NOTHING_TO_PUBLISH',
              message: 'There are no any changes to publish',
            },
          },
        },
      })
    );
    const result = await adminConfigService.publish(['themeConfig']);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe('There are no any changes to publish');
      expect(result.error.code).toBe('NOTHING_TO_PUBLISH');
    }
  });
});
