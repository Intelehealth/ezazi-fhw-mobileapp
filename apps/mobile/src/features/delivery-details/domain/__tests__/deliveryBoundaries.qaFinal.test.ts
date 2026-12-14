/**
 * Boundary tests of the Stage 3 date/time rules through the form's own rule collector (picker days -> stored form ->
 * package rules), with an injected clock. Wall-clock strings are built from the device's local fields, as the form does.
 */
import '@/core/i18n';
import { renderHook } from '@testing-library/react-native';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';

import { useDeliveryFields } from '@/core/config/published';
import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';
import { isoDayOf } from '@/core/utils/datetime';

import { clampDateLimits, resolveDateLimit } from '../dateLimits';
import { initialDeliveryValues, type DeliveryFormValues } from '../deliveryForm';
import { collectDeliveryErrors, type DeliveryRuleContext } from '../deliveryForm.schema';

const MIN = 60_000;
const NOW = new Date(2026, 11, 10, 0, 10, 30).getTime(); // 10 Dec 2026, 00:10:30: just after midnight, seconds on purpose
const p2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (at: number) => `${p2(new Date(at).getHours())}:${p2(new Date(at).getMinutes())}`;
const stored = (at: number) => `${p2(new Date(at).getDate())}/${p2(new Date(at).getMonth() + 1)}/${new Date(at).getFullYear()}`;
const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).getTime();

beforeEach(() => resetConfigForTests());

const context = (activeLabourDiagnosed: string | null = null, extra: Partial<DeliveryRuleContext> = {}): DeliveryRuleContext => {
  const { result } = renderHook(() => useDeliveryFields());
  return { activeLabourDiagnosed, birthWeightBounds: {}, fields: result.current, ...extra };
};

const form = (delivery: number, placenta: number): DeliveryFormValues => ({
  ...initialDeliveryValues(),
  [F.DATE_OF_DELIVERY]: isoDayOf(delivery),
  [F.TIME_OF_DELIVERY]: hhmm(delivery),
  [F.MODE_OF_DELIVERY]: 'Normal Vaginal Delivery',
  [F.PERINEAL_TEAR]: V.NO,
  [F.PLACENTA_STATUS]: 'Complete',
  [F.PLACENTA_DATE]: isoDayOf(placenta),
  [F.PLACENTA_TIME]: hhmm(placenta),
  [F.AMTSL]: ['None'],
  [F.BIRTH_TYPE]: V.LIVE_BIRTH,
  [F.SEX]: 'Female',
  [F.APGAR_1_MIN]: '8',
  [F.APGAR_5_MIN]: '9',
  [F.RESUSCITATION]: V.NO,
  [F.BIRTH_WEIGHT]: '3000',
  [F.SKIN_TO_SKIN]: V.YES,
  [F.BREASTFED_FIRST_HOUR]: V.YES,
  [F.GESTATION]: 'Full-term',
  [F.CONGENITAL_ANOMALY]: V.NO,
});
const run = (values: DeliveryFormValues, ctx = context(), now = NOW) => collectDeliveryErrors(values, ctx, now);
const reasons = (values: DeliveryFormValues, ctx = context(), now = NOW) => run(values, ctx, now).errors.map((e) => `${e.id}:${e.reason}`);

describe('delivery date and time against now', () => {
  // now is 00:10:30 on the 10th: the current minute is 00:10
  it.each([
    ['the previous minute (00:09)', at(10, 0, 9), []],
    ['the current minute (00:10) is refused: strictly before now', at(10, 0, 10), [`${F.DATE_OF_DELIVERY}:future`]],
    ['the next minute (00:11)', at(10, 0, 11), [`${F.DATE_OF_DELIVERY}:future`]],
    ['yesterday 23:59, across midnight', at(9, 23, 59), []],
    ['tomorrow 00:00', at(11, 0, 0), [`${F.DATE_OF_DELIVERY}:future`]],
  ])('delivery %s', (_name, delivery, expected) => {
    // the placenta is 1 minute after the delivery, so only the delivery check can speak
    const placenta = Math.min(delivery + MIN, NOW - 40_000);
    const got = reasons(form(delivery, Math.max(placenta, delivery + MIN > NOW ? delivery + MIN : placenta)));
    expect(got.filter((r) => r.startsWith(F.DATE_OF_DELIVERY))).toEqual(expected);
  });

  it('seconds of "now" never leak in: 00:10:59 is still the 00:10 minute', () => {
    const late = at(10, 0, 10) + 59_000;
    expect(reasons(form(at(10, 0, 10), at(10, 0, 10)), context(), late)).toContain(`${F.DATE_OF_DELIVERY}:future`);
  });
});

describe('placenta against delivery and now (a delivery before midnight, a placenta after it)', () => {
  const delivery = at(9, 23, 50);
  it.each([
    [0, [`${F.PLACENTA_TIME}:notAfterDelivery`], false],
    [1, [], false],
    [30, [], false],
    [31, [], true],
    [60, [], true],
    [61, [`${F.PLACENTA_TIME}:tooLate`], false],
  ] as const)('placenta %i min after (across midnight): errors %j, third-stage caution %s', (after, errors, warn) => {
    const result = run(form(delivery, delivery + after * MIN), context(null), at(10, 3, 0));
    expect(result.errors.map((e) => `${e.id}:${e.reason}`)).toEqual(errors);
    expect(result.warnings.length > 0).toBe(warn);
  });

  it('a placenta BEFORE the delivery on the previous day is refused, and one in the future is refused with its own text', () => {
    expect(reasons(form(delivery, at(9, 23, 0)), context(null), at(10, 3, 0))).toEqual([`${F.PLACENTA_TIME}:notAfterDelivery`]);
    // delivery 00:05, placenta 00:25, now 00:10:30: the placenta is 15 minutes ahead
    expect(reasons(form(at(10, 0, 5), at(10, 0, 25)))).toEqual([`${F.PLACENTA_DATE}:future`]);
  });

  it('the placenta in the current minute is accepted (Android: placenta may equal now), one minute later is not', () => {
    const d = at(10, 0, 5);
    expect(reasons(form(d, at(10, 0, 10)))).toEqual([]);
    expect(reasons(form(d, at(10, 0, 11)))).toEqual([`${F.PLACENTA_DATE}:future`]);
  });

  it('a placenta with only a date and no time (or the reverse) is a mandatory error on that input, not a crash', () => {
    const v = { ...form(delivery, delivery + 10 * MIN), [F.PLACENTA_TIME]: '' };
    expect(reasons(v, context(null), at(10, 3, 0))).toEqual([`${F.PLACENTA_TIME}:mandatory`]);
    const w = { ...form(delivery, delivery + 10 * MIN), [F.PLACENTA_DATE]: '' };
    expect(reasons(w, context(null), at(10, 3, 0))).toEqual([`${F.PLACENTA_DATE}:mandatory`]);
  });
});

describe('delivery against the active-labour time (Admission obs OR patient attribute: same stored text)', () => {
  const delivery = at(9, 12, 0);
  const d = form(delivery, delivery + 10 * MIN);
  const labour = (time: number) => `${stored(time)} ${hhmm(time)}`;
  it.each([
    ['the same minute', delivery, [`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]],
    ['one minute before the delivery', delivery - MIN, []],
    ['one minute after the delivery', delivery + MIN, [`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]],
    ['the day after', at(10, 0, 0), [`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]],
  ])('active labour %s', (_name, time, expected) => {
    expect(reasons(d, context(labour(time)))).toEqual(expected);
  });

  it.each([
    ['08/12/2026 21:30', []],
    ['  08/12/2026 21:30  ', []],
    ['8/12/2026 21:30', []],
    ['09/12/2026 12:00 PM', [`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]], // 12:00 PM = noon: same minute as the delivery
    ['09/12/2026 11:59 AM', []],
    ['09/12/2026', []], // a date without a time cannot be compared: skipped, as Android
    ['garbage', []],
    ['', []],
    [null, []],
  ])('stored text %j', (text, expected) => {
    expect(reasons(d, context(text as string | null))).toEqual(expected);
  });
});

describe('date limits from the admin config', () => {
  const NOWMS = at(10, 12, 0);
  const today = isoDayOf(NOWMS);
  it('"today" and moved days, weeks, months, years across a month boundary', () => {
    expect(resolveDateLimit({ value: 0, unit: 'days' }, NOWMS, { activeLabourDiagnosed: null, deliveryDate: null })).toBe(today);
    expect(resolveDateLimit({ value: -10, unit: 'days' }, NOWMS, { activeLabourDiagnosed: null, deliveryDate: null })).toBe('2026-11-30');
    expect(resolveDateLimit({ value: 1, unit: 'months' }, at(31, 1, 0), { activeLabourDiagnosed: null, deliveryDate: null })).toBe('2027-01-31');
  });
  it('clamp: maxDate in the past is lifted to today; minDate after the floor is lowered to it; no floor, no earliest day', () => {
    expect(clampDateLimits({ minDate: '2026-12-09', maxDate: '2026-12-08' }, today, '2026-12-05')).toEqual({ minDate: '2026-12-05', maxDate: today });
    expect(clampDateLimits({ minDate: '2026-12-01', maxDate: '2027-01-01' }, today, '2026-12-05')).toEqual({ minDate: '2026-12-01', maxDate: '2027-01-01' });
    expect(clampDateLimits({ minDate: '2026-12-09', maxDate: null }, today, null)).toEqual({ minDate: null, maxDate: null });
  });
});

describe('required flags raised by the admin', () => {
  const enable = (section: string, key: string) =>
    setConfigForTests({ screens: { stage3: { sections: [{ key: section, fields: [{ key, isMandatory: true }] }] } } });
  const live = form(at(9, 12, 0), at(9, 12, 20));

  it('placental abnormality: empty is refused once raised, "No" is fine, "Yes" then asks for the details (Android A 570-578)', () => {
    enable('placentaAndMembranes', 'placentaCordAbnormality');
    expect(reasons(live)).toEqual([`${F.PLACENTA_ABNORMALITY}:mandatory`]);
    expect(reasons({ ...live, [F.PLACENTA_ABNORMALITY]: V.NO })).toEqual([]);
    expect(reasons({ ...live, [F.PLACENTA_ABNORMALITY]: V.YES })).toEqual([`${F.PLACENTA_ABNORMALITY_DETAILS}:mandatory`]);
  });

  it('abnormality details are asked only when shown: raised flag on them with "No" is ignored', () => {
    enable('placentaAndMembranes', 'placentaCordAbnormalityDetails');
    expect(reasons({ ...live, [F.PLACENTA_ABNORMALITY]: V.NO })).toEqual([]);
    expect(reasons({ ...live, [F.PLACENTA_ABNORMALITY]: V.YES })).toEqual([`${F.PLACENTA_ABNORMALITY_DETAILS}:mandatory`]);
  });

  it('stillbirth type: raised flag asks on a Still Birth only', () => {
    enable('newbornDetails', 'typeOfStillbirth');
    expect(reasons(live)).toEqual([]);
    const still = { ...live, [F.BIRTH_TYPE]: V.STILLBIRTH };
    expect(reasons(still)).toEqual([`${F.STILLBIRTH_TYPE}:mandatory`]);
    expect(reasons({ ...still, [F.STILLBIRTH_TYPE]: V.MACERATED })).toEqual([]);
  });

  it('a whitespace-only answer counts as empty for a raised flag', () => {
    enable('placentaAndMembranes', 'placentaCordAbnormality');
    expect(reasons({ ...live, [F.PLACENTA_ABNORMALITY]: '   ' })).toEqual([`${F.PLACENTA_ABNORMALITY}:mandatory`]);
  });
});

describe('birth weight boundaries (5 digits, admin limits Live Birth only)', () => {
  const live = form(at(9, 12, 0), at(9, 12, 20));
  it.each([
    ['0', []], ['1', []], ['99999', []], ['100000', [`${F.BIRTH_WEIGHT}:outOfRange`]], ['12a', [`${F.BIRTH_WEIGHT}:outOfRange`]], ['-5', [`${F.BIRTH_WEIGHT}:outOfRange`]], ['3.5', [`${F.BIRTH_WEIGHT}:outOfRange`]], [' 3000 ', []], ['', [`${F.BIRTH_WEIGHT}:mandatory`]],
  ])('weight %j on a Live Birth', (weight, expected) => {
    expect(reasons({ ...live, [F.BIRTH_WEIGHT]: weight })).toEqual(expected);
  });
  it('admin limits: 2500 and 4000 are inside 2500-4000, 2499 and 4001 are not; a Still Birth is never limited', () => {
    const bounds = { min: 2500, max: 4000 };
    const r = (w: string, type: string = V.LIVE_BIRTH) => reasons({ ...live, [F.BIRTH_TYPE]: type, [F.BIRTH_WEIGHT]: w }, context(null, { birthWeightBounds: bounds }));
    expect(r('2500')).toEqual([]);
    expect(r('4000')).toEqual([]);
    expect(r('2499')).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
    expect(r('4001')).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
    expect(r('500', V.STILLBIRTH)).toEqual([]);
  });
});
