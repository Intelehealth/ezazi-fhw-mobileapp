import { useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { MonitoringStage, ResolvedAlertTable, ResolvedRangeTable, ResolvedRiskScore } from '@ezazi/clinical-rules';
import type { FeatureName, FieldPath } from '@ezazi/schemas';
import type { ResolvedConfig } from '@ezazi/services';
import { toFieldView, type FieldView } from './fieldView';
import { PinnedConfigContext } from './PinnedConfig';
import { usePublishedConfigStore } from './runtime/configStore';

/** The config in effect here: the pinned one inside `<PinnedConfig>`, else the live one. */
export function usePublishedConfig(): ResolvedConfig {
  const pinned = useContext(PinnedConfigContext);
  // Inside <PinnedConfig> the selector returns the same object every time, so a new version re-renders nothing.
  return usePublishedConfigStore((state) => pinned ?? state.config);
}

/** Whether a module (stage4, chat, video call, …) is switched on. */
export function useFeature(name: FeatureName): boolean {
  return usePublishedConfig().document.features[name].isEnabled;
}

/** One field as a screen renders it. Recomputed only when the config or the language changes. */
export function useField(path: FieldPath): FieldView {
  const config = usePublishedConfig();
  const { i18n } = useTranslation();
  return useMemo(() => toFieldView(config, path, i18n.language), [config, path, i18n.language]);
}

/** The ranges clinical-rules checks use for a card of this stage (pass in place of the profile id). */
export function useRangeTable(stage: MonitoringStage): ResolvedRangeTable {
  return usePublishedConfig().ranges[stage];
}

/** The alert thresholds for a card of this stage (pass to `getAlertCode` as its source). */
export function useAlertTable(stage: MonitoringStage): ResolvedAlertTable {
  return usePublishedConfig().alerts[stage];
}

/** The risk score numbers (pass to `computeVisitRisk`). */
export function useRiskScore(): ResolvedRiskScore {
  return usePublishedConfig().riskScore;
}
