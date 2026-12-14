import { DELIVERY_FIELD_ID as F, DELIVERY_CONCEPT_KEY as C, DELIVERY_SECTION_ID as S, DELIVERY_VALUE as V } from '../constants';
import { deliveryFieldLabelKey, deliveryOptionLabelKey, deliverySectionLabelKey } from '../constants/i18nKeys';
import type { DeliveryFieldId, DeliverySectionId } from '../constants';
import { deepFreeze } from '../internal/deepFreeze';
import type { OptionDefinition } from '../fields/types';
import { DELIVERY_INPUT_LIMITS, DELIVERY_LIMITS } from '../ranges/deliveryLimits';
import type { DeliveryFieldDefinition, DeliverySectionDefinition } from './types';

/**
 * The Stage 3 form's fields and options, in Android's order. Source (whitelabel-master `4a010a3`, CR-normalised lines):
 * `WomenDeliveryDetailsActivity.kt` (A), `DeliveryDetailsUIController.kt` (U), `res/values/arrays_ezazi.xml` (X),
 * `res/layout/activity_women_delivery_details.xml`. Option `value`s are Android's stored English text; a label may
 * change, a value never.
 */

const option = (ownerId: DeliveryFieldId, slug: string, value: string): OptionDefinition => ({
  value,
  labelKey: deliveryOptionLabelKey(ownerId, slug),
  androidLabel: value,
});

const YES_NO = (ownerId: DeliveryFieldId): readonly OptionDefinition[] => [
  option(ownerId, 'yes', V.YES),
  option(ownerId, 'no', V.NO),
];

const section = (id: DeliverySectionId, androidLabel: string): DeliverySectionDefinition => ({
  id,
  labelKey: deliverySectionLabelKey(id),
  androidLabel,
});

export const DELIVERY_SECTIONS: readonly DeliverySectionDefinition[] = deepFreeze([
  section(S.WOMEN_DELIVERY, 'Woman Delivery Details'),
  section(S.PLACENTA_AND_MEMBRANES, 'Placenta & Membrane Delivery'),
  section(S.NEWBORN_DETAILS, 'Newborn Details'),
]);

// X 197-204 mode_of_delivery_array; the four labels are strings_ezazi.xml 201-204.
const MODE_OPTIONS = [
  option(F.MODE_OF_DELIVERY, 'normalVaginal', 'Normal Vaginal Delivery'),
  option(F.MODE_OF_DELIVERY, 'normalVaginalEpisiotomy', 'Normal Vaginal Delivery with Episiotomy'),
  option(F.MODE_OF_DELIVERY, 'ventouse', 'Ventouse Assisted Vaginal Delivery'),
  option(F.MODE_OF_DELIVERY, 'forceps', 'Forceps Assisted Vaginal Delivery'),
  option(F.MODE_OF_DELIVERY, 'other', V.OTHER),
];

// X 240-245 perineal_tear_degree
const DEGREE_OPTIONS = [
  option(F.PERINEAL_TEAR_DEGREE, 'first', 'First Degree'),
  option(F.PERINEAL_TEAR_DEGREE, 'second', 'Second Degree'),
  option(F.PERINEAL_TEAR_DEGREE, 'third', 'Third Degree'),
  option(F.PERINEAL_TEAR_DEGREE, 'fourth', 'Fourth Degree'),
];

// X 247-250 placenta_and_membranes
const PLACENTA_STATUS_OPTIONS = [
  option(F.PLACENTA_STATUS, 'complete', 'Complete'),
  option(F.PLACENTA_STATUS, 'retained', 'Retained'),
];

// X 206-218 amtsl_options. The micro sign is U+00B5 (Android's bytes C2 B5), not the Greek mu.
const AMTSL_OPTIONS = [
  option(F.AMTSL, 'none', V.NONE),
  option(F.AMTSL, 'oxytocinIm', 'Oxytocin 10 IU intramuscular (IM)'),
  option(F.AMTSL, 'oxytocinIv', 'Oxytocin 10 IU slow intravenous (IV)'),
  option(F.AMTSL, 'misoprostol200', 'Misoprostol 200 µg Oral'),
  option(F.AMTSL, 'misoprostol400', 'Misoprostol 400 µg Oral'),
  option(F.AMTSL, 'misoprostol600', 'Misoprostol 600 µg Oral'),
  option(F.AMTSL, 'tranexamicAcid', 'Tranexamic acid 1 g (100 mg/1 ml) slow intravenous (IV)'),
  option(F.AMTSL, 'methylergometrine', 'Methylergometrine Injection'),
  option(F.AMTSL, 'carbetocinIm', 'Carbetocin 100 µg intramuscular (IM)'),
  option(F.AMTSL, 'carbetocinIv', 'Carbetocin 100 µg intravenous (IV)'),
  option(F.AMTSL, 'other', V.OTHER),
];

// X 252-255 types_of_birth
const BIRTH_TYPE_OPTIONS = [
  option(F.BIRTH_TYPE, 'liveBirth', V.LIVE_BIRTH),
  option(F.BIRTH_TYPE, 'stillbirth', V.STILLBIRTH),
];

// X 303-306 type_of_stillbirth_options
const STILLBIRTH_TYPE_OPTIONS = [
  option(F.STILLBIRTH_TYPE, 'fresh', V.FRESH),
  option(F.STILLBIRTH_TYPE, 'macerated', V.MACERATED),
];

// X 257-261 baby_gender
const SEX_OPTIONS = [
  option(F.SEX, 'female', 'Female'),
  option(F.SEX, 'male', 'Male'),
  option(F.SEX, 'ambiguous', 'Ambiguous'),
];

// X 290-302 apgar_scores: "0".."10", the same bounds the range check uses.
const apgarOptions = (ownerId: DeliveryFieldId): readonly OptionDefinition[] =>
  Array.from({ length: DELIVERY_LIMITS.apgar.max - DELIVERY_LIMITS.apgar.min + 1 }, (_, index) => {
    const score = String(DELIVERY_LIMITS.apgar.min + index);
    return option(ownerId, `score${score}`, score);
  });

// X 220-225 gestation_options: a category, not a number of weeks, despite the label.
const GESTATION_OPTIONS = [
  option(F.GESTATION, 'fullTerm', 'Full-term'),
  option(F.GESTATION, 'preTerm', 'Pre-term'),
  option(F.GESTATION, 'iugr', 'IUGR'),
  option(F.GESTATION, 'postTerm', 'Post-term'),
];

// X 227-238 congenital_anomalies_options
const ANOMALY_OPTIONS = [
  option(F.CONGENITAL_ANOMALY_TYPES, 'oroFacialClefts', 'Oro-facial clefts (Cleft lip/cleft palate)'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'neuralTubeDefects', 'Neural tube defects'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'ctev', 'Congenital talipes equinovarus (CTEV/Clubfoot)'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'limbReductionDefects', 'Limb reduction defects'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'hypospadias', 'Hypospadias'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'exomphalos', 'Exomphalos'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'omphalocele', 'Omphalocele'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'gastroschisis', 'Gastroschisis'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'imperforateAnus', 'Imperforate anus'),
  option(F.CONGENITAL_ANOMALY_TYPES, 'other', V.OTHER),
];

const field = (
  id: DeliveryFieldId,
  sectionId: DeliverySectionId,
  conceptKey: DeliveryFieldDefinition['conceptKey'],
  androidLabel: string,
  input: DeliveryFieldDefinition['input'],
  required: DeliveryFieldDefinition['required'],
  androidSource: string,
  visibleWhen?: DeliveryFieldDefinition['visibleWhen'],
): DeliveryFieldDefinition => ({
  id,
  section: sectionId,
  conceptKey,
  labelKey: deliveryFieldLabelKey(id),
  androidLabel,
  input,
  required,
  androidSource,
  ...(visibleWhen ? { visibleWhen } : {}),
});

// Android shows these from the start and hides (and clears) them only for a Stillbirth (U 670-702); "required" stays Live Birth only.
const live = { field: F.BIRTH_TYPE, notEquals: V.STILLBIRTH } as const;

export const DELIVERY_FIELDS: readonly DeliveryFieldDefinition[] = deepFreeze([
  // Section 1: Woman Delivery Details
  field(F.DATE_OF_DELIVERY, S.WOMEN_DELIVERY, C.DATE_OF_DELIVERY, 'Date of Delivery', { kind: 'date' }, 'always', 'A 132-138'),
  field(F.TIME_OF_DELIVERY, S.WOMEN_DELIVERY, C.TIME_OF_DELIVERY, 'Time of Delivery', { kind: 'time' }, 'always', 'A 141-147'),
  field(F.MODE_OF_DELIVERY, S.WOMEN_DELIVERY, C.MODE_OF_DELIVERY, 'Mode of Delivery', { kind: 'select', options: MODE_OPTIONS }, 'always', 'A 205-211; X 197-204'),
  field(F.MODE_OF_DELIVERY_OTHER, S.WOMEN_DELIVERY, null, 'Please specify', { kind: 'text' }, 'whenShown', 'A 212-220; U 157-183', { field: F.MODE_OF_DELIVERY, equals: V.OTHER }),
  field(F.PERINEAL_TEAR, S.WOMEN_DELIVERY, C.PERINEAL_TEAR, 'Perineal Tear', { kind: 'yesNo', options: YES_NO(F.PERINEAL_TEAR) }, 'always', 'A 529-537'),
  field(F.PERINEAL_TEAR_DEGREE, S.WOMEN_DELIVERY, C.DEGREE_OF_PERINEAL_TEAR, 'Degree of Perineal Tear', { kind: 'select', options: DEGREE_OPTIONS }, 'whenShown', 'A 541-548; U 515-541; X 240-245', { field: F.PERINEAL_TEAR, equals: V.YES }),

  // Section 2: Placenta & Membrane Delivery
  field(F.PLACENTA_STATUS, S.PLACENTA_AND_MEMBRANES, C.PLACENTA_MEMBRANE_STATUS, 'Placenta & Membrane Status', { kind: 'select', options: PLACENTA_STATUS_OPTIONS }, 'always', 'A 223-229; X 247-250'),
  field(F.PLACENTA_DATE, S.PLACENTA_AND_MEMBRANES, C.PLACENTA_DELIVERY_DATE, 'Date of Placenta Delivery', { kind: 'date' }, 'always', 'A 231-237'),
  field(F.PLACENTA_TIME, S.PLACENTA_AND_MEMBRANES, C.PLACENTA_DELIVERY_TIME, 'Time of Placenta Delivery', { kind: 'time' }, 'always', 'A 239-245'),
  field(F.PLACENTA_ABNORMALITY, S.PLACENTA_AND_MEMBRANES, C.PLACENTA_CORD_ABNORMALITY, 'Placental or Cord Abnormality', { kind: 'yesNo', options: YES_NO(F.PLACENTA_ABNORMALITY) }, 'optional', 'A 560-580'),
  field(F.PLACENTA_ABNORMALITY_DETAILS, S.PLACENTA_AND_MEMBRANES, null, 'Please specify', { kind: 'text' }, 'whenShown', 'A 570-578', { field: F.PLACENTA_ABNORMALITY, equals: V.YES }),
  field(F.AMTSL, S.PLACENTA_AND_MEMBRANES, C.MEDICATIONS_AMTSL, 'Medications for AMTSL', { kind: 'multiSelect', options: AMTSL_OPTIONS, exclusiveValue: V.NONE }, 'always', 'A 292-295; X 206-218; GenericMultiChoiceAdapter 211-240'),
  field(F.AMTSL_OTHER, S.PLACENTA_AND_MEMBRANES, null, 'Please specify', { kind: 'text' }, 'whenShown', 'A 296-301', { field: F.AMTSL, includes: V.OTHER }),

  // Section 3: Newborn Details
  field(F.BIRTH_TYPE, S.NEWBORN_DETAILS, C.BIRTH_TYPE, 'Type of Birth', { kind: 'select', options: BIRTH_TYPE_OPTIONS }, 'always', 'A 303-306; X 252-255'),
  field(F.STILLBIRTH_TYPE, S.NEWBORN_DETAILS, null, 'Type of Stillbirth', { kind: 'select', options: STILLBIRTH_TYPE_OPTIONS }, 'optional', 'U 704-711, 825-844; X 303-306', { field: F.BIRTH_TYPE, equals: V.STILLBIRTH }),
  field(F.SEX, S.NEWBORN_DETAILS, C.SEX, 'Sex', { kind: 'select', options: SEX_OPTIONS }, 'always', 'A 308-311; X 257-261'),
  field(F.APGAR_1_MIN, S.NEWBORN_DETAILS, C.APGAR_1_MIN, 'APGAR Score at 1 minute', { kind: 'select', options: apgarOptions(F.APGAR_1_MIN) }, 'liveBirth', 'A 318-321, 328-331; U 670-702', live),
  field(F.APGAR_5_MIN, S.NEWBORN_DETAILS, C.APGAR_5_MIN, 'APGAR Score at 5 minutes', { kind: 'select', options: apgarOptions(F.APGAR_5_MIN) }, 'liveBirth', 'A 323-326, 332-335; U 670-702', live),
  field(F.RESUSCITATION, S.NEWBORN_DETAILS, C.RESUSCITATION, 'Resuscitation', { kind: 'select', options: YES_NO(F.RESUSCITATION) }, 'liveBirth', 'A 336-339', live),
  // Always on screen (U 689 hides it nowhere); only a Live Birth must fill it. No range (decided 2026-12-09).
  field(F.BIRTH_WEIGHT, S.NEWBORN_DETAILS, C.BIRTH_WEIGHT, 'Birth Weight (in grams)', { kind: 'integerText', limits: DELIVERY_INPUT_LIMITS[F.BIRTH_WEIGHT] }, 'liveBirth', 'A 340-346; layout 676-692'),
  field(F.SKIN_TO_SKIN, S.NEWBORN_DETAILS, C.SKIN_CONTACT, 'Skin-to-skin contact', { kind: 'select', options: YES_NO(F.SKIN_TO_SKIN) }, 'liveBirth', 'A 349-355', live),
  field(F.BREASTFED_FIRST_HOUR, S.NEWBORN_DETAILS, C.BREASTFED_FIRSTHOUR, 'Breastfed within 1 hour of delivery', { kind: 'select', options: YES_NO(F.BREASTFED_FIRST_HOUR) }, 'liveBirth', 'A 357-363', live),
  // Always on screen; the label says "(weeks)" but the values are a category (X 220-225).
  field(F.GESTATION, S.NEWBORN_DETAILS, C.GESTATION, 'Gestation (weeks)', { kind: 'select', options: GESTATION_OPTIONS }, 'liveBirth', 'A 365-368; X 220-225'),
  field(F.CONGENITAL_ANOMALY, S.NEWBORN_DETAILS, C.CONGENITAL_ANOMALY, 'Congenital Anomalies', { kind: 'yesNo', options: YES_NO(F.CONGENITAL_ANOMALY) }, 'always', 'A 582-588'),
  field(F.CONGENITAL_ANOMALY_TYPES, S.NEWBORN_DETAILS, null, 'Specify Anomaly', { kind: 'multiSelect', options: ANOMALY_OPTIONS }, 'whenShown', 'A 591-599; X 227-238', { field: F.CONGENITAL_ANOMALY, equals: V.YES }),
  field(F.CONGENITAL_ANOMALY_OTHER, S.NEWBORN_DETAILS, null, 'Please specify', { kind: 'text' }, 'whenShown', 'A 601-613', { field: F.CONGENITAL_ANOMALY_TYPES, includes: V.OTHER }),
]);

const BY_ID: ReadonlyMap<DeliveryFieldId, DeliveryFieldDefinition> = new Map(DELIVERY_FIELDS.map((f) => [f.id, f]));

export function getDeliveryField(id: DeliveryFieldId): DeliveryFieldDefinition {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`Unknown delivery field: ${id}`);
  return found;
}

export function getDeliverySectionFields(sectionId: DeliverySectionId): readonly DeliveryFieldDefinition[] {
  return DELIVERY_FIELDS.filter((f) => f.section === sectionId);
}
