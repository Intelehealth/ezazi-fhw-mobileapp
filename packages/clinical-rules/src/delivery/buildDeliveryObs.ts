import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '../constants';
import type { DeliveryConceptKey, DeliveryFieldId } from '../constants';
import { javaTrim } from '../internal/javaTrim';
import { encodeAmtsl, encodeBirthType, encodeCongenitalAnomaly, encodeWithDetails } from '../storage/deliveryText';
import { getDeliveryField } from './deliveryFields';
import type { DeliveryInput } from './types';
import { answerList, answerText, isDeliveryFieldVisible } from './visibility';

/** One obs to insert. The app resolves `conceptKey` to its uuid and adds encounter, creator and time. */
export interface DeliveryObsDraft {
  readonly fieldId: DeliveryFieldId;
  readonly conceptKey: DeliveryConceptKey;
  readonly value: string;
}

/**
 * The obs for a validated Stage 3 form, in Android's mapper order. Empty values write nothing (mapper 20).
 * Birth type is written for every baby; APGAR, birth weight, skin-to-skin, breastfeeding, congenital anomaly and
 * resuscitation only for a Live Birth; birth weight and congenital anomaly also for a Stillbirth (mapper 48-60);
 * Stillbirth never writes the rest. Validate with `validateDelivery` first.
 *
 * Deviation: an input the form hides is not stored. Android reads the text of a control even after it was hidden,
 * so Perineal Tear "Yes", a degree, then "No" still saved the degree (A 434; same for the "Please specify" texts).
 */
export function buildDeliveryObs(input: DeliveryInput): DeliveryObsDraft[] {
  const drafts: DeliveryObsDraft[] = [];
  const text = (id: DeliveryFieldId): string => (isDeliveryFieldVisible(id, input) ? javaTrim(answerText(input[id]) ?? '') : '');

  const add = (id: DeliveryFieldId, value: string): void => {
    const { conceptKey } = getDeliveryField(id);
    if (conceptKey === null) throw new Error(`Delivery field ${id} is stored inside another value`);
    if (value !== '') drafts.push({ fieldId: id, conceptKey, value });
  };

  const live = answerText(input[F.BIRTH_TYPE]) === V.LIVE_BIRTH;
  const still = answerText(input[F.BIRTH_TYPE]) === V.STILLBIRTH;
  const congenital = (): string =>
    encodeCongenitalAnomaly(
      answerText(input[F.CONGENITAL_ANOMALY]),
      isDeliveryFieldVisible(F.CONGENITAL_ANOMALY_TYPES, input) ? answerList(input[F.CONGENITAL_ANOMALY_TYPES]) : [],
      text(F.CONGENITAL_ANOMALY_OTHER),
    );

  add(F.DATE_OF_DELIVERY, text(F.DATE_OF_DELIVERY));
  add(F.TIME_OF_DELIVERY, text(F.TIME_OF_DELIVERY));
  add(F.MODE_OF_DELIVERY, encodeWithDetails(text(F.MODE_OF_DELIVERY), text(F.MODE_OF_DELIVERY_OTHER)));
  add(F.PERINEAL_TEAR, text(F.PERINEAL_TEAR));
  add(F.PERINEAL_TEAR_DEGREE, text(F.PERINEAL_TEAR_DEGREE));
  add(F.PLACENTA_STATUS, text(F.PLACENTA_STATUS));
  add(F.PLACENTA_DATE, text(F.PLACENTA_DATE));
  add(F.PLACENTA_TIME, text(F.PLACENTA_TIME));
  add(F.PLACENTA_ABNORMALITY, encodeWithDetails(text(F.PLACENTA_ABNORMALITY), text(F.PLACENTA_ABNORMALITY_DETAILS), [V.YES]));
  add(F.AMTSL, encodeAmtsl(answerList(input[F.AMTSL]), text(F.AMTSL_OTHER)));
  add(F.BIRTH_TYPE, encodeBirthType(javaTrim(answerText(input[F.BIRTH_TYPE]) ?? ''), text(F.STILLBIRTH_TYPE)));
  add(F.SEX, text(F.SEX));
  add(F.GESTATION, text(F.GESTATION));

  if (live) {
    add(F.APGAR_1_MIN, text(F.APGAR_1_MIN));
    add(F.APGAR_5_MIN, text(F.APGAR_5_MIN));
    add(F.BIRTH_WEIGHT, text(F.BIRTH_WEIGHT));
    add(F.SKIN_TO_SKIN, text(F.SKIN_TO_SKIN));
    add(F.BREASTFED_FIRST_HOUR, text(F.BREASTFED_FIRST_HOUR));
    add(F.CONGENITAL_ANOMALY, congenital());
    add(F.RESUSCITATION, text(F.RESUSCITATION));
  }
  if (still) {
    add(F.BIRTH_WEIGHT, text(F.BIRTH_WEIGHT));
    add(F.CONGENITAL_ANOMALY, congenital());
  }
  return drafts;
}
