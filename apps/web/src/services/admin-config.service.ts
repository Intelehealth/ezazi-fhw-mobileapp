import {
  ApiError,
  failure,
  mapAxiosError,
  success,
  type ApiResult,
} from '@ezazi/api-client';
import { configHttpClient } from './http';
import type {
  ConfigStatus,
  FieldFlag,
  FieldLabel,
  PublishResult,
  ThemeConfigItem,
  ThemeSave,
} from '../types/admin-config.types';

/** Each switch's endpoint under a section's API base (`/api/pr`, `/api/stage3`, …). */
const FLAG_PATHS: Record<FieldFlag, string> = {
  isEnabled: 'updateIsEnabled',
  isMandatory: 'updateIsMandatory',
  isEditable: 'updateIsEditable',
};

async function call<T>(
  request: () => Promise<{ data: T }>
): Promise<ApiResult<T>> {
  try {
    return success((await request()).data);
  } catch (error) {
    return failure(mapAxiosError(error));
  }
}

/*
 * A 200 whose body is not the expected JSON — with no VITE_CONFIG_URL, axios
 * resolves these paths against the web app's own dev server, which answers
 * with its index.html — must fail as an error, not crash a screen.
 */
function unexpectedResponse(): ApiError {
  return new ApiError(
    'api',
    'Unexpected response from the configuration service. Check VITE_CONFIG_URL.',
    { code: 'UNEXPECTED_RESPONSE' }
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * The configuration service's admin API, behind the Admin Actions screens.
 * Every write saves at once and marks its section unpublished; the apps see
 * it only after `publish`.
 */
export const adminConfigService = {
  /** GET /api/config/status — the publish status of every section. */
  async getStatus(): Promise<ApiResult<ConfigStatus>> {
    const result = await call(() =>
      configHttpClient.get<ConfigStatus>('/api/config/status')
    );
    if (
      result.ok &&
      !(isObject(result.data) && Array.isArray(result.data.keys))
    ) {
      return failure(unexpectedResponse());
    }
    return result;
  },

  /** POST /api/config/publish — only `keys`; other sections keep their pending changes. */
  async publish(keys: string[]): Promise<ApiResult<PublishResult>> {
    const result = await call(() =>
      configHttpClient.post<PublishResult>('/api/config/publish', { keys })
    );
    if (
      result.ok &&
      !(isObject(result.data) && typeof result.data.version === 'number')
    ) {
      return failure(unexpectedResponse());
    }
    return result;
  },

  /** GET {apiBase}/all — the section's fields, as the module returns them. */
  async getFields(apiBase: string): Promise<ApiResult<unknown>> {
    const result = await call(() =>
      configHttpClient.get<unknown>(`${apiBase}/all`)
    );
    if (result.ok && !isObject(result.data))
      return failure(unexpectedResponse());
    return result;
  },

  /** PUT {apiBase}/updateIsEnabled|updateIsMandatory|updateIsEditable/:id */
  updateFlag(
    apiBase: string,
    id: number,
    flag: FieldFlag,
    value: boolean
  ): Promise<ApiResult<unknown>> {
    return call(() =>
      configHttpClient.put(`${apiBase}/${FLAG_PATHS[flag]}/${id}`, {
        [flag]: value,
      })
    );
  },

  /** PUT {apiBase}/updateLabel/:id — the whole label, every language. */
  updateLabel(
    apiBase: string,
    id: number,
    label: FieldLabel
  ): Promise<ApiResult<unknown>> {
    return call(() =>
      configHttpClient.put(`${apiBase}/updateLabel/${id}`, { label })
    );
  },

  /** GET /api/themeConfig/all — every branding key with its stored value. */
  async getThemeConfig(): Promise<ApiResult<ThemeConfigItem[]>> {
    const result = await call(() =>
      configHttpClient.get<{ themeConfig: ThemeConfigItem[] }>(
        '/api/themeConfig/all'
      )
    );
    if (!result.ok) return result;
    if (!(isObject(result.data) && Array.isArray(result.data.themeConfig))) {
      return failure(unexpectedResponse());
    }
    return success(result.data.themeConfig);
  },

  /**
   * PUT /api/themeConfig/save, multipart — the White Labelling Save: each
   * changed key as a part named after it, a logo as a file. The service
   * stores them all or none.
   */
  saveTheme(changes: ThemeSave): Promise<ApiResult<unknown>> {
    const form = new FormData();
    for (const [key, value] of Object.entries(changes)) {
      if (value !== undefined) form.append(key, value);
    }
    return call(() => configHttpClient.put('/api/themeConfig/save', form));
  },

  /**
   * POST {apiBase}/discardChanges — a section back to its last published
   * version; a field section before its first publish, to the seeded one.
   */
  discardChanges(apiBase: string): Promise<ApiResult<unknown>> {
    return call(() => configHttpClient.post(`${apiBase}/discardChanges`));
  },
};
