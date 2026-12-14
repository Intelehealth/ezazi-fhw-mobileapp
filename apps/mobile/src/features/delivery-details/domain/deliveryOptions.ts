import { getDeliveryField } from '@ezazi/clinical-rules';
import type { DeliveryFieldId } from '@ezazi/clinical-rules';

import type { FieldView } from '@/core/config/published';
import type { ChoiceOption } from '@/core/ui/controlLook';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The server label for a language: the exact key (`en-IN`), else its base language (`en`); blank is no label. */
function serverLabel(label: Readonly<Record<string, string>> | undefined, language: string): string | null {
  if (!label) return null;
  for (const key of [language, language.split('-')[0]!]) {
    const text = label[key]?.trim();
    if (text) return text;
  }
  return null;
}

/**
 * The options an input offers: the package's options, in Android's order, that the admin left enabled. The stored
 * `value` is always the package's (Android's English text; a config can never change it); only the label may follow
 * the admin's text for the language, else the app's own translation.
 */
export function deliveryOptions(id: DeliveryFieldId, view: FieldView, language: string, t: Translate): ChoiceOption[] {
  const { input } = getDeliveryField(id);
  if (!('options' in input)) return [];
  const enabled = new Map(view.options.map((option) => [option.value, option]));
  return input.options
    .filter((option) => enabled.size === 0 || enabled.has(option.value))
    .map((option) => ({
      value: option.value,
      label: serverLabel(enabled.get(option.value)?.label, language) ?? t(option.labelKey, { defaultValue: option.androidLabel }),
    }));
}
