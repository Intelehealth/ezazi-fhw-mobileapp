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

  it.each([
    ['status', () => adminConfigService.getStatus(), 'get'],
    ['publish', () => adminConfigService.publish(['themeConfig']), 'post'],
    ['fields', () => adminConfigService.getFields('/api/pr'), 'get'],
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
