import type { MonitoringStage, ValidationRange } from '@ezazi/clinical-rules';
import type { FieldPath, FieldValidation, OptionConfig } from '@ezazi/schemas';
import { MONITORING_STAGES, hasPackageRange, type ResolvedConfig } from '@ezazi/services';

/** The text rules a screen may use. Numbers (min, max, unit, decimals) come only from `range`. */
export type TextValidation = Pick<FieldValidation, 'charset' | 'allowedSymbols' | 'minLength' | 'maxLength' | 'pattern'>;

function textValidationOf(validation: FieldValidation | undefined): TextValidation | null {
  if (!validation) return null;
  const { charset, allowedSymbols, minLength, maxLength, pattern } = validation;
  return { charset, allowedSymbols, minLength, maxLength, pattern };
}

/** What a screen needs to render one configured field. */
export interface FieldView {
  readonly path: FieldPath;
  /** False: render nothing. */
  readonly visible: boolean;
  /** Mark with * and block Save when empty. Never true for a hidden field. */
  readonly required: boolean;
  /** False: read-only when editing a saved record. */
  readonly editable: boolean;
  /** The server label for the current language; null means use the screen's translation key. */
  readonly labelOverride: string | null;
  /** Enabled options only, in code order. */
  readonly options: readonly OptionConfig[];
  /** Text rules (length, charset, pattern) for `textRule`. Numbers use `range`, never these. */
  readonly validation: TextValidation | null;
  /** The resolved clinical-rules range on a Stage 1/2 field; null elsewhere until the package owns one. */
  readonly range: ValidationRange | null;
}

const MONITORING: ReadonlySet<string> = new Set(MONITORING_STAGES);

/**
 * The server label for a language: the exact key (`en-IN`), else its base language (`en`). An empty
 * or blank label is no label, so the translation shows instead of an empty one.
 */
function labelFor(label: Readonly<Record<string, string>> | undefined, language: string): string | null {
  if (!label) return null;
  for (const key of [language, language.split('-')[0]]) {
    const text = label[key]?.trim();
    if (text) return text;
  }
  return null;
}

/** Pure: a field of a resolved config, as a screen uses it. */
export function toFieldView(config: ResolvedConfig, path: FieldPath, language: string): FieldView {
  const field = config.fields[path];
  const screen = path.slice(0, path.indexOf('.'));
  const range =
    MONITORING.has(screen) && hasPackageRange(field.key) ? config.ranges[screen as MonitoringStage][field.key] : null;
  return {
    path,
    visible: field.isEnabled,
    required: field.isEnabled && field.isMandatory,
    editable: field.isEditable,
    labelOverride: labelFor(field.label, language),
    options: (field.options ?? []).filter((option) => option.isEnabled),
    validation: textValidationOf(field.validation),
    range,
  };
}
