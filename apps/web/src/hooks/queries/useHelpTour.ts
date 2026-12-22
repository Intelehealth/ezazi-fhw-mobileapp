import { useQuery } from '@tanstack/react-query';
import type { ApiError } from '@ezazi/api-client';
import type { AppConfig } from '@ezazi/types';
import { configService } from '../../services/config.service';
import { toHelpTourSteps, type TourStep } from '../../utils/help-tour';

/**
 * The doctor dashboard's help tour, from the published config (the admin's
 * White Labelling › Help Tour JSON). Shares useAppConfig's ['app-config']
 * query, so the config is downloaded once for both.
 */
export function useHelpTour({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery<AppConfig, ApiError, TourStep[]>({
    queryKey: ['app-config'],
    queryFn: async () => {
      const result = await configService.getPublishedConfig();
      if (!result.ok) throw result.error;
      return result.data;
    },
    select: toHelpTourSteps,
    staleTime: 60 * 60_000,
    retry: 1,
    enabled,
  });
}
