import type { DeliveryConceptKey, DeliveryFieldId, DeliverySectionId } from '../constants';
import type { OptionDefinition } from '../fields/types';
import type { IntegerLimits } from '../ranges/types';

/**
 * A visible-when rule as plain data: the controlling input `equals` one value (and is answered), is answered with
 * anything but `notEquals` (an unanswered input still passes), or a picked list `includes` a value.
 */
export type DeliveryCondition =
  | { readonly field: DeliveryFieldId; readonly equals: string }
  | { readonly field: DeliveryFieldId; readonly notEquals: string }
  | { readonly field: DeliveryFieldId; readonly includes: string };

/**
 * `always`: Save needs it. `whenShown`: needed only while it is shown. `liveBirth`: needed for a Live Birth
 * (Android never checks it for a Stillbirth, though birth weight and gestation stay on screen).
 * `optional`: never needed.
 */
export type DeliveryRequirement = 'always' | 'whenShown' | 'liveBirth' | 'optional';

export type DeliveryInputSpec =
  | { readonly kind: 'date' } // stored dd/MM/yyyy
  | { readonly kind: 'time' } // stored HH:mm
  | { readonly kind: 'select'; readonly options: readonly OptionDefinition[] }
  | { readonly kind: 'yesNo'; readonly options: readonly OptionDefinition[] }
  | {
      readonly kind: 'multiSelect';
      readonly options: readonly OptionDefinition[];
      /** Picking it clears every other pick, and picking another clears it (`GenericMultiChoiceAdapter` 211-240). */
      readonly exclusiveValue?: string;
    }
  | { readonly kind: 'integerText'; readonly limits: IntegerLimits }
  | { readonly kind: 'text' };

/** One input of the Stage 3 form. Pure data: no logic, no uuid. */
export interface DeliveryFieldDefinition {
  readonly id: DeliveryFieldId;
  readonly section: DeliverySectionId;
  /** Null for the "Please specify" texts, which are stored inside their main value. */
  readonly conceptKey: DeliveryConceptKey | null;
  readonly labelKey: string;
  readonly androidLabel: string;
  readonly input: DeliveryInputSpec;
  readonly required: DeliveryRequirement;
  readonly visibleWhen?: DeliveryCondition;
  readonly androidSource: string;
}

export interface DeliverySectionDefinition {
  readonly id: DeliverySectionId;
  readonly labelKey: string;
  readonly androidLabel: string;
}

/** One answer: text, a list for the two multi-selects, or nothing yet. */
export type DeliveryAnswer = string | readonly string[] | null | undefined;

/** What the form holds when the nurse taps Save, keyed by input id. Dates `dd/MM/yyyy`, times `HH:mm`. */
export type DeliveryInput = Readonly<Partial<Record<DeliveryFieldId, DeliveryAnswer>>>;
