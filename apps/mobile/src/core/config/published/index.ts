/**
 * Server-driven config for screens (CONFIG_CONVENTIONS.md). Features import from here only;
 * headless code uses `runtime/loader`; only core/session starts or refreshes the sync.
 */
export { useAlertTable, useFeature, useField, usePublishedConfig, useRangeTable, useRiskScore } from './hooks';
export { ConfigField } from './ConfigField';
export { PinnedConfig } from './PinnedConfig';
export { useScreenConfig } from './useScreenConfig';
export { deliveryFieldPath, useBirthWeightBounds, useDeliveryField, useDeliveryFields } from './stage3';
export { isPhoneNumber, phoneRuleOf, usePhoneRule, type PhoneRule } from './phoneRule';
export type { ConfiguredProps, FormScreen, ScreenConfig, ScreenField } from './useScreenConfig';
export { toFieldView } from './fieldView';
export type { FieldView, FieldLimits } from './fieldView';
export { textRule, textRules, inputTypePattern, FIELD_RULE_MESSAGE } from '@ezazi/schemas';
export type { FeatureName, FieldPath } from '@ezazi/schemas';
export { isFieldShown } from '@ezazi/services';
export type { ResolvedConfig, ShownAnswers } from '@ezazi/services';
