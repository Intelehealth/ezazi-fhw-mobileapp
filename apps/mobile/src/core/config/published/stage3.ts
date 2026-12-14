import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DELIVERY_FIELDS } from '@ezazi/clinical-rules';
import type { BirthWeightBounds, DeliveryFieldId } from '@ezazi/clinical-rules';
import { DELIVERY_FIELD_PATH } from '@ezazi/services';
import type { FieldPath } from '@ezazi/schemas';
import { toFieldView, type FieldView } from './fieldView';
import { useField, usePublishedConfig } from './hooks';

/**
 * The config path of a Stage 3 (Delivery Details) input. The inputs are `@ezazi/clinical-rules`'
 * (what the form holds and saves); the paths are the published config's (what an admin changes).
 */
export function deliveryFieldPath(id: DeliveryFieldId): FieldPath {
  return DELIVERY_FIELD_PATH[id];
}

/**
 * One Stage 3 input as the screen renders it: label override, enabled options, text rules, date and
 * time limits, mandatory flag. Wrap the screen in `<PinnedConfig>`. Whether the input is on screen
 * at all (tear degree, stillbirth type, "Other" texts) and whether a Live Birth must fill it is the
 * package's rule (`isDeliveryFieldVisible`, `validateDelivery`), never this config. Where the form
 * is stricter than Android (an admin makes an optional input mandatory), `required` here adds to the
 * package's rule. Without any server document the bundled Android document answers.
 */
export function useDeliveryField(id: DeliveryFieldId): FieldView {
  return alwaysEditable(useField(deliveryFieldPath(id)));
}

/**
 * Android has no read-only Stage 3 input, and a mandatory input an admin locks could never be filled (Save would stay
 * blocked). So `isEditable` is ignored for Stage 3: every input is editable. The document is still accepted.
 */
function alwaysEditable(view: FieldView): FieldView {
  return view.editable ? view : { ...view, editable: true };
}

/**
 * The birth weight limits in grams an admin sent (empty object: no limit, as in Android). Pass them to
 * `validateDelivery` as `context.birthWeightBounds` and show them in the message. Applied even while the clinical
 * numbers of Stage 1/2 are held back (`APPLY_CLINICAL_OVERRIDES`): the admin is the only owner of this number.
 */
export function useBirthWeightBounds(): BirthWeightBounds {
  return usePublishedConfig().birthWeight;
}

/**
 * Every Stage 3 input as the screen renders it, in one call: `useDeliveryField` for all of them. The form needs all of
 * them at once (its Save rules read each input's mandatory flag), and a hook cannot be called in a loop. Same
 * rules as `useDeliveryField`: inside `<PinnedConfig>` it is the config as the form opened.
 */
export function useDeliveryFields(): Readonly<Record<DeliveryFieldId, FieldView>> {
  const config = usePublishedConfig();
  const { i18n } = useTranslation();
  return useMemo(
    () =>
      Object.fromEntries(
        DELIVERY_FIELDS.map((definition) => [definition.id, alwaysEditable(toFieldView(config, deliveryFieldPath(definition.id), i18n.language))]),
      ) as Record<DeliveryFieldId, FieldView>,
    [config, i18n.language],
  );
}
