import { useQuery } from '@tanstack/react-query';
import type { ApiError } from '@ezazi/api-client';
import { adminConfigService } from '../../services/admin-config.service';
import { toAdminFieldTabs } from '../../utils/admin-fields';
import { toThemeSettings } from '../../utils/theme-config';
import type { AdminFieldSection } from '../../modules/admin-actions/admin-sections';
import type {
  AdminFieldTab,
  ConfigStatus,
  ThemeSettings,
} from '../../types/admin-config.types';

/** Query keys of the Admin Actions screens. */
export const adminConfigKeys = {
  all: ['admin-config'] as const,
  status: () => [...adminConfigKeys.all, 'status'] as const,
  fields: (sectionId: string) =>
    [...adminConfigKeys.all, 'fields', sectionId] as const,
  theme: () => [...adminConfigKeys.all, 'theme'] as const,
};

/** Every section's publish status: the cards and the Publish buttons read it. */
export function useConfigStatus() {
  return useQuery<ConfigStatus, ApiError>({
    queryKey: adminConfigKeys.status(),
    queryFn: async () => {
      const result = await adminConfigService.getStatus();
      if (!result.ok) throw result.error;
      return result.data;
    },
  });
}

/** A field section's tabs and rows (utils/admin-fields.ts). */
export function useAdminFields(section: AdminFieldSection) {
  return useQuery<AdminFieldTab[], ApiError | Error>({
    queryKey: adminConfigKeys.fields(section.id),
    queryFn: async () => {
      const result = await adminConfigService.getFields(section.apiBase);
      if (!result.ok) throw result.error;
      return toAdminFieldTabs(section.source, result.data);
    },
  });
}

/** The White Labelling screen's branding keys (utils/theme-config.ts). */
export function useThemeConfig() {
  return useQuery<ThemeSettings, ApiError>({
    queryKey: adminConfigKeys.theme(),
    queryFn: async () => {
      const result = await adminConfigService.getThemeConfig();
      if (!result.ok) throw result.error;
      return toThemeSettings(result.data);
    },
  });
}
