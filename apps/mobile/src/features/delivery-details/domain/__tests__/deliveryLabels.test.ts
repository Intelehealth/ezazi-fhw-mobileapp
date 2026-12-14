import {
  DELIVERY_FIELDS,
  DELIVERY_FIELD_ID as F,
  DELIVERY_SECTIONS,
  deliveryValidationMessageKey,
} from '@ezazi/clinical-rules';

import en from '@/core/i18n/locales/en.json';

import { DELIVERY_CONTROL } from '../deliveryControls';

const lookup = (key: string): unknown =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en);

// Every (input, reason) pair `validateDelivery` and the form's admin rule can raise.
const VALIDATION: [string, string][] = [
  ...DELIVERY_FIELDS.map((field): [string, string] => [field.id, 'mandatory']),
  [F.DATE_OF_DELIVERY, 'future'],
  [F.DATE_OF_DELIVERY, 'beforeActiveLabour'],
  [F.PLACENTA_DATE, 'future'],
  [F.PLACENTA_TIME, 'notAfterDelivery'],
  [F.PLACENTA_TIME, 'tooLate'],
  [F.APGAR_1_MIN, 'outOfRange'],
  [F.APGAR_5_MIN, 'outOfRange'],
  [F.BIRTH_WEIGHT, 'outOfRange'],
  [F.AMTSL, 'exclusiveOption'],
];

describe('English texts for the delivery form', () => {
  const keys = [
    ...DELIVERY_FIELDS.flatMap((field) => [field.labelKey, ...('options' in field.input ? field.input.options.map((option) => option.labelKey) : [])]),
    ...DELIVERY_SECTIONS.map((section) => section.labelKey),
    ...VALIDATION.map(([id, reason]) => deliveryValidationMessageKey(id, reason)),
    // The inputs whose control shows a placeholder.
    ...DELIVERY_FIELDS.filter((field) => ['date', 'time', 'dropdown', 'multiDropdown', 'weight', 'text'].includes(DELIVERY_CONTROL[field.id])).map((field) => `delivery.placeholder.${field.id}`),
    'delivery.title', 'delivery.next', 'delivery.continue', 'delivery.back', 'delivery.save', 'delivery.saved',
    'delivery.header.gravida', 'delivery.header.gravidaMissing', 'delivery.header.identityLine', 'delivery.header.identityLineNoAge', 'delivery.header.close',
    'delivery.range.between', 'delivery.range.atLeast', 'delivery.range.atMost',
    'delivery.warning.prolongedThirdStage',
    'delivery.leave.title', 'delivery.leave.message', 'delivery.leave.yes',
    'delivery.saveFailed.title', 'delivery.saveFailed.message',
    'delivery.alreadyRecorded.title', 'delivery.alreadyRecorded.message',
  ];

  it('has a non-empty English text for every key the form uses', () => {
    expect(keys.filter((key) => typeof lookup(key) !== 'string' || lookup(key) === '')).toEqual([]);
  });

  it('fills the limits from the rule: no minutes or grams typed into a message', () => {
    expect(lookup(deliveryValidationMessageKey(F.PLACENTA_TIME, 'tooLate'))).toContain('{{minutes}}');
    expect(lookup('delivery.warning.prolongedThirdStage')).toContain('{{minutes}}');
    expect(lookup(deliveryValidationMessageKey(F.BIRTH_WEIGHT, 'outOfRange'))).toContain('{{range}}');
    expect(JSON.stringify(lookup('delivery.validation'))).not.toMatch(/\b(30|60)\b/);
  });

  it('uses Android\'s mandatory text', () => {
    expect(lookup(deliveryValidationMessageKey(F.SEX, 'mandatory'))).toBe('This field is mandatory');
  });
});
