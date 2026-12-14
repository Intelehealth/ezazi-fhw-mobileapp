import { describe, it, expect } from 'vitest';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '../../constants';
import { isProlongedThirdStage, placentaIntervalMinutes, validateDelivery } from '../validateDelivery';
import type { DeliveryInput } from '../types';
import { INDIA, LIVE_BIRTH_FORM, NEPAL, NOW, STILLBIRTH_FORM } from './fixtures';

const errorsOf = (input: DeliveryInput, context = NEPAL, now = NOW) =>
  validateDelivery(input, context, now).errors.map((e) => `${e.id}:${e.reason}`);
const withForm = (patch: DeliveryInput): DeliveryInput => ({ ...LIVE_BIRTH_FORM, ...patch });

describe('a complete form', () => {
  it('is valid for a Live Birth and for a Stillbirth, with no warning', () => {
    expect(validateDelivery(LIVE_BIRTH_FORM, NEPAL, NOW)).toEqual({ errors: [], warnings: [] });
    expect(validateDelivery(STILLBIRTH_FORM, NEPAL, NOW)).toEqual({ errors: [], warnings: [] });
  });
  it('rejects a non-finite clock (programmer error)', () => {
    expect(() => validateDelivery(LIVE_BIRTH_FORM, NEPAL, Number.NaN)).toThrow();
  });
});

describe('mandatory inputs (A 132-373), one at a time', () => {
  it.each([
    F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.MODE_OF_DELIVERY, F.PERINEAL_TEAR, F.PLACENTA_STATUS, F.PLACENTA_DATE,
    F.PLACENTA_TIME, F.AMTSL, F.BIRTH_TYPE, F.SEX, F.CONGENITAL_ANOMALY,
  ] as const)('%s empty gives mandatory (null, empty and missing)', (id) => {
    for (const empty of [null, '', undefined, []]) {
      const errors = errorsOf(withForm({ [id]: empty as never }));
      expect(errors).toContain(`${id}:mandatory`);
    }
  });

  it.each([F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.BIRTH_WEIGHT, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR, F.GESTATION] as const)(
    '%s is needed for a Live Birth and not for a Stillbirth',
    (id) => {
      expect(errorsOf(withForm({ [id]: '' }))).toEqual([`${id}:mandatory`]);
      expect(errorsOf({ ...STILLBIRTH_FORM, [id]: '' })).toEqual([]);
    },
  );

  it('the abnormality and the stillbirth type are optional', () => {
    expect(errorsOf(withForm({ [F.PLACENTA_ABNORMALITY]: null }))).toEqual([]);
    expect(errorsOf({ ...STILLBIRTH_FORM, [F.STILLBIRTH_TYPE]: null })).toEqual([]);
  });

  it('Mode of Delivery is trimmed before the check; other texts are not (A 205 vs 132)', () => {
    expect(errorsOf(withForm({ [F.MODE_OF_DELIVERY]: '   ' }))).toEqual([`${F.MODE_OF_DELIVERY}:mandatory`]);
    expect(errorsOf(withForm({ [F.DATE_OF_DELIVERY]: ' ' }))).toContain(`${F.DATE_OF_DELIVERY}:mandatory`);
  });

  it('DEVIATION: a whitespace-only specify text counts as empty (Android accepts it)', () => {
    expect(errorsOf(withForm({ [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: '   ' }))).toEqual([`${F.MODE_OF_DELIVERY_OTHER}:mandatory`]);
    expect(errorsOf(withForm({ [F.AMTSL]: [V.OTHER], [F.AMTSL_OTHER]: ' ' }))).toEqual([`${F.AMTSL_OTHER}:mandatory`]);
    expect(errorsOf(withForm({ [F.PLACENTA_ABNORMALITY]: V.YES, [F.PLACENTA_ABNORMALITY_DETAILS]: '  ' }))).toEqual([`${F.PLACENTA_ABNORMALITY_DETAILS}:mandatory`]);
  });

  it('every message key is delivery.validation.<id>.<reason>', () => {
    const { errors } = validateDelivery({}, NEPAL, NOW);
    expect(errors[0]).toEqual({ id: F.DATE_OF_DELIVERY, reason: 'mandatory', messageKey: 'delivery.validation.dateOfDelivery.mandatory' });
  });

  it('an empty form lists the errors in Android’s order, the first being the one Android shows', () => {
    expect(errorsOf({}).map((e) => e.split(':')[0])).toEqual([
      'dateOfDelivery', 'timeOfDelivery', 'modeOfDelivery', 'perinealTear', 'placentaStatus', 'placentaDate', 'placentaTime',
      'amtsl', 'birthType', 'sex', 'congenitalAnomaly',
    ]);
  });
});

describe('conditional inputs (hidden ones never block, shown ones are needed)', () => {
  it('Mode Other needs its text', () => {
    expect(errorsOf(withForm({ [F.MODE_OF_DELIVERY]: V.OTHER }))).toEqual([`${F.MODE_OF_DELIVERY_OTHER}:mandatory`]);
    expect(errorsOf(withForm({ [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: 'Vacuum' }))).toEqual([]);
    expect(errorsOf(withForm({ [F.MODE_OF_DELIVERY_OTHER]: '' }))).toEqual([]);
  });
  it('Perineal tear Yes needs the degree; No does not, even with a stale degree', () => {
    expect(errorsOf(withForm({ [F.PERINEAL_TEAR]: V.YES }))).toEqual([`${F.PERINEAL_TEAR_DEGREE}:mandatory`]);
    expect(errorsOf(withForm({ [F.PERINEAL_TEAR]: V.YES, [F.PERINEAL_TEAR_DEGREE]: 'Second Degree' }))).toEqual([]);
    expect(errorsOf(withForm({ [F.PERINEAL_TEAR]: V.NO, [F.PERINEAL_TEAR_DEGREE]: '' }))).toEqual([]);
  });
  it('an abnormality Yes needs its text', () => {
    expect(errorsOf(withForm({ [F.PLACENTA_ABNORMALITY]: V.YES }))).toEqual([`${F.PLACENTA_ABNORMALITY_DETAILS}:mandatory`]);
    expect(errorsOf(withForm({ [F.PLACENTA_ABNORMALITY]: V.NO }))).toEqual([]);
  });
  it('AMTSL Other (anywhere in the list) needs its text', () => {
    expect(errorsOf(withForm({ [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)', V.OTHER] }))).toEqual([`${F.AMTSL_OTHER}:mandatory`]);
    expect(errorsOf(withForm({ [F.AMTSL]: [V.OTHER], [F.AMTSL_OTHER]: 'x' }))).toEqual([]);
  });
  it('AMTSL None together with another medication is refused (exclusive)', () => {
    expect(errorsOf(withForm({ [F.AMTSL]: [V.NONE] }))).toEqual([]);
    expect(errorsOf(withForm({ [F.AMTSL]: [V.NONE, 'Oxytocin 10 IU intramuscular (IM)'] }))).toEqual([`${F.AMTSL}:exclusiveOption`]);
    expect(errorsOf(withForm({ [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)', V.NONE] }))).toEqual([`${F.AMTSL}:exclusiveOption`]);
  });
  it('a congenital Yes needs a type, and a lone Other needs its text (A 600-611)', () => {
    expect(errorsOf(withForm({ [F.CONGENITAL_ANOMALY]: V.YES }))).toEqual([`${F.CONGENITAL_ANOMALY_TYPES}:mandatory`]);
    expect(errorsOf(withForm({ [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: [V.OTHER] }))).toEqual([`${F.CONGENITAL_ANOMALY_OTHER}:mandatory`]);
    expect(errorsOf(withForm({ [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: ['Hypospadias'] }))).toEqual([]);
    // Android checks `text == "Other"`: with several picks the text is not required.
    expect(errorsOf(withForm({ [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: ['Hypospadias', V.OTHER] }))).toEqual([]);
    expect(errorsOf(withForm({ [F.CONGENITAL_ANOMALY]: V.NO, [F.CONGENITAL_ANOMALY_TYPES]: [] }))).toEqual([]);
  });
  it('the anomaly question is needed for a Stillbirth too', () => {
    expect(errorsOf({ ...STILLBIRTH_FORM, [F.CONGENITAL_ANOMALY]: null })).toEqual([`${F.CONGENITAL_ANOMALY}:mandatory`]);
  });
  it('sex is needed for a Stillbirth too', () => {
    expect(errorsOf({ ...STILLBIRTH_FORM, [F.SEX]: '' })).toEqual([`${F.SEX}:mandatory`]);
  });
});

describe('delivery date and time (A 149-198), device zone +05:45, now = 16:15:15', () => {
  const at = (time: string, date = '09/12/2026') => errorsOf(withForm({ [F.DATE_OF_DELIVERY]: date, [F.TIME_OF_DELIVERY]: time, [F.PLACENTA_TIME]: '16:10', [F.PLACENTA_DATE]: date }));

  it('the current minute is rejected, the previous minute accepted (strictly before now to the minute)', () => {
    expect(at('16:15')).toContain(`${F.DATE_OF_DELIVERY}:future`);
    expect(at('16:16')).toContain(`${F.DATE_OF_DELIVERY}:future`);
    expect(errorsOf(withForm({ [F.TIME_OF_DELIVERY]: '16:14', [F.PLACENTA_TIME]: '16:15' }))).toEqual([]);
  });
  it('a later date is in the future', () => {
    expect(at('10:00', '10/12/2026')).toContain(`${F.DATE_OF_DELIVERY}:future`);
  });
  it('an unreadable date or time counts as mandatory on the date', () => {
    expect(at('25:00')).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`]);
    expect(at('10:00', '31/04/2026')).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`]);
  });
  it('must be strictly after the active-labour time (08:00): equal fails, one minute later passes', () => {
    const form = (time: string, placenta: string) => errorsOf(withForm({ [F.TIME_OF_DELIVERY]: time, [F.PLACENTA_TIME]: placenta }));
    expect(form('08:00', '08:10')).toEqual([`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]);
    expect(form('07:59', '08:10')).toEqual([`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]);
    expect(form('08:01', '08:10')).toEqual([]);
  });
  it('skips that check when the value is missing or unreadable (A 192), and reads a 12-hour value', () => {
    expect(errorsOf(withForm({ [F.TIME_OF_DELIVERY]: '07:00', [F.PLACENTA_TIME]: '07:10' }), INDIA)).toEqual([]);
    expect(errorsOf(withForm({ [F.TIME_OF_DELIVERY]: '07:00', [F.PLACENTA_TIME]: '07:10' }), { ...NEPAL, activeLabourDiagnosed: 'garbage' })).toEqual([]);
    const pm = { ...NEPAL, activeLabourDiagnosed: '09/12/2026 02:00 PM' };
    expect(errorsOf(withForm({ [F.TIME_OF_DELIVERY]: '14:00', [F.PLACENTA_TIME]: '14:10' }), pm)).toEqual([`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]);
    expect(errorsOf(withForm({ [F.TIME_OF_DELIVERY]: '14:01', [F.PLACENTA_TIME]: '14:10' }), pm)).toEqual([]);
  });
  it('the zone offset moves the "now" boundary', () => {
    const delivery = withForm({ [F.TIME_OF_DELIVERY]: '15:55', [F.PLACENTA_TIME]: '16:00' });
    expect(errorsOf(delivery, { ...NEPAL, utcOffsetMinutes: 345 })).toEqual([]); // now 16:15
    expect(errorsOf(delivery, { ...NEPAL, utcOffsetMinutes: 330 })).toEqual([]); // now 16:00 -> placenta may equal now
    expect(errorsOf(delivery, { ...NEPAL, utcOffsetMinutes: 320 })).toEqual([`${F.DATE_OF_DELIVERY}:future`]); // now 15:50
  });
});

describe('placenta timing (A 261-287), boundaries to the minute', () => {
  const plac = (time: string, delivery = '15:00') => errorsOf(withForm({ [F.TIME_OF_DELIVERY]: delivery, [F.PLACENTA_TIME]: time }));

  it('same minute and earlier are "not after delivery"', () => {
    expect(plac('15:00')).toEqual([`${F.PLACENTA_TIME}:notAfterDelivery`]);
    expect(plac('14:59')).toEqual([`${F.PLACENTA_TIME}:notAfterDelivery`]);
    expect(plac('15:01')).toEqual([]);
  });
  it('60 minutes is allowed, 61 is too late', () => {
    expect(plac('16:00')).toEqual([]);
    expect(plac('16:01')).toEqual([`${F.PLACENTA_TIME}:tooLate`]);
  });
  it('a placenta after the current minute is in the future; equal to it is allowed (the asymmetry is Android’s)', () => {
    expect(plac('16:15', '15:30')).toEqual([]);
    expect(plac('16:16', '15:30')).toEqual([`${F.PLACENTA_DATE}:future`]);
  });
  it('past midnight: the date is part of the interval', () => {
    const night = { ...NEPAL, activeLabourDiagnosed: '08/12/2026 08:00' };
    const form = withForm({ [F.DATE_OF_DELIVERY]: '08/12/2026', [F.TIME_OF_DELIVERY]: '23:50', [F.PLACENTA_DATE]: '09/12/2026', [F.PLACENTA_TIME]: '00:10' });
    expect(errorsOf(form, night)).toEqual([]);
    expect(errorsOf({ ...form, [F.PLACENTA_DATE]: '08/12/2026' }, night)).toEqual([`${F.PLACENTA_TIME}:notAfterDelivery`]);
  });
  it('is not checked when the delivery itself is invalid, so the first error stays Android’s', () => {
    expect(errorsOf(withForm({ [F.TIME_OF_DELIVERY]: '16:15', [F.PLACENTA_TIME]: '16:50' }))).toEqual([`${F.DATE_OF_DELIVERY}:future`]);
  });
  it('an unreadable placenta date is mandatory on the placenta date', () => {
    expect(errorsOf(withForm({ [F.PLACENTA_TIME]: '99:99' }))).toEqual([`${F.PLACENTA_DATE}:mandatory`]);
  });
});

describe('prolonged third stage warning (A 649-662)', () => {
  const warn = (placenta: string) => validateDelivery(withForm({ [F.PLACENTA_TIME]: placenta }), NEPAL, NOW).warnings;
  it('30 minutes: no warning; 31: warning; 60: warning and still valid', () => {
    expect(warn('15:30')).toEqual([]);
    expect(warn('15:31')).toEqual([{ kind: 'prolongedThirdStage', minutes: 31 }]);
    expect(warn('16:00')).toEqual([{ kind: 'prolongedThirdStage', minutes: 60 }]);
    expect(validateDelivery(withForm({ [F.PLACENTA_TIME]: '16:00' }), NEPAL, NOW).errors).toEqual([]);
  });
  it('helpers agree', () => {
    expect(isProlongedThirdStage(30)).toBe(false);
    expect(isProlongedThirdStage(31)).toBe(true);
    expect(placentaIntervalMinutes('09/12/2026', '15:00', '09/12/2026', '15:45')).toBe(45);
    expect(placentaIntervalMinutes('09/12/2026', '15:00', '09/12/2026', '14:45')).toBe(-15);
    expect(placentaIntervalMinutes('', '15:00', '09/12/2026', '15:45')).toBeNull();
  });
});

describe('APGAR (A 328-335)', () => {
  it('accepts 0 and 10; rejects 11, -1, text and padded values', () => {
    for (const ok of ['0', '10']) expect(errorsOf(withForm({ [F.APGAR_1_MIN]: ok, [F.APGAR_5_MIN]: ok }))).toEqual([]);
    for (const bad of ['11', '-1', 'x', '7.5']) {
      expect(errorsOf(withForm({ [F.APGAR_1_MIN]: bad }))).toEqual([`${F.APGAR_1_MIN}:outOfRange`]);
      expect(errorsOf(withForm({ [F.APGAR_5_MIN]: bad }))).toEqual([`${F.APGAR_5_MIN}:outOfRange`]);
    }
  });
  it('is not checked for a Stillbirth', () => {
    expect(errorsOf({ ...STILLBIRTH_FORM, [F.APGAR_1_MIN]: '99' })).toEqual([]);
  });
});

describe('birth weight has no range (decided 2026-12-09)', () => {
  it.each(['0', '1', '99999', '00012'])('%s passes', (weight) => {
    expect(errorsOf(withForm({ [F.BIRTH_WEIGHT]: weight }))).toEqual([]);
  });
});

/**
 * Brute-force against a literal port of Android's date checks (A 166-198, 261-287): every delivery and placenta
 * minute offset around "now", compared with what the package reports for the FIRST error.
 */
describe('port of Android’s time checks', () => {
  const nowMin = Math.floor(NOW / 60000) + 345;
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = (minute: number): { date: string; time: string } => {
    const d = new Date(minute * 60000);
    return { date: `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`, time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
  };
  function android(delivery: number, placenta: number, labour: number): string | null {
    if (!(delivery < nowMin)) return 'dateOfDelivery:future';
    if (!(delivery > labour)) return 'dateOfDelivery:beforeActiveLabour';
    if (placenta > nowMin) return 'placentaDate:future';
    const interval = placenta - delivery;
    if (interval <= 0) return 'placentaTime:notAfterDelivery';
    if (interval > 60) return 'placentaTime:tooLate';
    return null;
  }
  it('agrees on every combination', () => {
    const labour = nowMin - 120;
    const context = { activeLabourDiagnosed: `${stamp(labour).date} ${stamp(labour).time}`, utcOffsetMinutes: 345 };
    let checked = 0;
    for (let d = -130; d <= 3; d += 1) {
      for (const gap of [-5, -1, 0, 1, 29, 30, 31, 59, 60, 61, 75]) {
        const delivery = nowMin + d;
        const placenta = delivery + gap;
        const form = withForm({
          [F.DATE_OF_DELIVERY]: stamp(delivery).date, [F.TIME_OF_DELIVERY]: stamp(delivery).time,
          [F.PLACENTA_DATE]: stamp(placenta).date, [F.PLACENTA_TIME]: stamp(placenta).time,
        });
        const first = validateDelivery(form, context, NOW).errors[0];
        expect(first ? `${first.id}:${first.reason}` : null).toBe(android(delivery, placenta, labour));
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(1400);
  });
});

describe('birth weight bounds (admin config, no Android rule)', () => {
  const run = (form: DeliveryInput, bounds?: { min?: number; max?: number }) =>
    validateDelivery(form, { ...NEPAL, birthWeightBounds: bounds }, NOW).errors;
  const weight = (value: string, base: DeliveryInput = LIVE_BIRTH_FORM): DeliveryInput => ({ ...base, [F.BIRTH_WEIGHT]: value });

  it('no bounds: any weight passes, as in Android', () => {
    expect(run(weight('1'))).toEqual([]);
    expect(run(weight('99999'), {})).toEqual([]);
  });

  it('a weight with surrounding spaces is checked against the bounds like the stored (trimmed) value', () => {
    expect(run(weight(' 299 '), { min: 300 })[0]).toMatchObject({ id: F.BIRTH_WEIGHT, reason: 'outOfRange' });
    expect(run(weight(' 300 '), { min: 300 })).toEqual([]);
  });

  it('min only, max only, both, with the boundaries inclusive', () => {
    expect(run(weight('299'), { min: 300 })[0]).toMatchObject({ id: F.BIRTH_WEIGHT, reason: 'outOfRange', bounds: { min: 300 } });
    expect(run(weight('300'), { min: 300 })).toEqual([]);
    expect(run(weight('7001'), { max: 7000 })[0]).toMatchObject({ id: F.BIRTH_WEIGHT, reason: 'outOfRange' });
    expect(run(weight('7000'), { max: 7000 })).toEqual([]);
    expect(run(weight('2999'), { min: 3000, max: 3000 })).toHaveLength(1);
    expect(run(weight('3000'), { min: 3000, max: 3000 })).toEqual([]);
  });

  it('does NOT apply to a Stillbirth: a small stillbirth can always be recorded (Android parity)', () => {
    expect(run(weight('100', STILLBIRTH_FORM), { min: 300 })).toEqual([]);
    expect(run(weight('9000', STILLBIRTH_FORM), { max: 7000 })).toEqual([]);
  });

  it('an empty weight is the mandatory error, not outOfRange; a Stillbirth may leave it empty', () => {
    expect(run({ ...LIVE_BIRTH_FORM, [F.BIRTH_WEIGHT]: '' }, { min: 300 }).map((e) => e.reason)).toEqual(['mandatory']);
    expect(run({ ...STILLBIRTH_FORM, [F.BIRTH_WEIGHT]: '' }, { min: 300 })).toEqual([]);
  });

  it('the message key is delivery.validation.birthWeight.outOfRange', () => {
    expect(run(weight('1'), { min: 300 })[0].messageKey).toBe('delivery.validation.birthWeight.outOfRange');
  });
});
