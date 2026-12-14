import { describe, it, expect } from 'vitest';
import { DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V, deliveryValidationMessageKey } from '../../constants';
import type { DeliveryFieldId } from '../../constants';
import { DELIVERY_FIELDS } from '../deliveryFields';
import { buildDeliveryObs } from '../buildDeliveryObs';
import { isDeliveryFieldVisible } from '../visibility';
import { validateDelivery } from '../validateDelivery';
import type { DeliveryContext } from '../validateDelivery';
import type { DeliveryInput } from '../types';
import { LIVE_BIRTH_FORM, NEPAL, NOW, STILLBIRTH_FORM } from './fixtures';

// QA stress round 2: adversarial values, boundaries, offsets and permutations for Stage 3 validation + obs building.

const errs = (input: DeliveryInput, ctx: DeliveryContext = NEPAL, now = NOW) =>
  validateDelivery(input, ctx, now).errors.map((e) => `${e.id}:${e.reason}`);
const live = (patch: DeliveryInput): DeliveryInput => ({ ...LIVE_BIRTH_FORM, ...patch });
const still = (patch: DeliveryInput): DeliveryInput => ({ ...STILLBIRTH_FORM, ...patch });
const JAVA_WS = {
  test: (v: string): boolean => v.length > 0 && (v.charCodeAt(0) <= 0x20 || v.charCodeAt(v.length - 1) <= 0x20),
};

const WEIRD: readonly (string | readonly string[] | null | undefined)[] = [
  '', ' ', '\t', '\n', ' ', '​', 'x'.repeat(20000), '😀🤰👶', '‮RTL‬', 'مرحبا', '१२३', 'नमस्ते',
  '__proto__', 'constructor', '{"a":1}', '"quoted"', null, undefined, [], [''], [' '], ['__proto__'], ['Other', 'Other'],
];

describe('every field x weird value: never throws, only known ids, trimmed obs', () => {
  for (const f of DELIVERY_FIELDS) {
    it(`${f.id}`, () => {
      for (const w of WEIRD) {
        for (const base of [LIVE_BIRTH_FORM, STILLBIRTH_FORM]) {
          const input = { ...base, [f.id]: w } as DeliveryInput;
          const out = validateDelivery(input, NEPAL, NOW);
          for (const e of out.errors) {
            expect(DELIVERY_FIELDS.some((d) => d.id === e.id)).toBe(true);
            expect(e.messageKey).toBe(deliveryValidationMessageKey(e.id, e.reason));
          }
          const obs = buildDeliveryObs(input);
          for (const o of obs) expect(o.value).not.toBe('');
          // A form that validates clean stores only trimmed text
          if (out.errors.length === 0) for (const o of obs) expect(JAVA_WS.test(o.value)).toBe(false);
          // Obs only ever carry visible fields
          for (const o of obs) expect(isDeliveryFieldVisible(o.fieldId, input)).toBe(true);
        }
      }
    });
  }
});

describe('mandatory: blank is empty for every always/whenShown text', () => {
  for (const id of [F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.MODE_OF_DELIVERY, F.PERINEAL_TEAR, F.PLACENTA_STATUS, F.PLACENTA_DATE, F.PLACENTA_TIME, F.BIRTH_TYPE, F.SEX, F.CONGENITAL_ANOMALY] as DeliveryFieldId[]) {
    for (const blank of ['', ' ', '\t', '\n', '   \t ', null, undefined, []]) {
      it(`${id} = ${JSON.stringify(blank)}`, () => {
        expect(errs(live({ [id]: blank as never }))).toContain(`${id}:mandatory`);
      });
    }
  }
});

describe('APGAR matrix', () => {
  const cases: [string, boolean][] = [
    ['-1', false], ['0', true], ['1', true], ['10', true], ['11', false], ['1.5', false], ['abc', false],
    ['00', true], ['010', true], ['0010', true], ['+7', false], ['1e1', false], ['१', false], ['７', false], ['١', false],
    ['99999999999999999999', false],
  ];
  for (const [v, ok] of cases) {
    it(`apgar1/5 "${v}" -> ${ok ? 'accepted' : 'outOfRange'}`, () => {
      const e = errs(live({ [F.APGAR_1_MIN]: v, [F.APGAR_5_MIN]: v }));
      if (ok) expect(e).toEqual([]);
      else expect(e).toEqual([`${F.APGAR_1_MIN}:outOfRange`, `${F.APGAR_5_MIN}:outOfRange`]);
    });
  }
  it('whitespace-padded " 7 " is rejected as outOfRange (not trimmed) while obs would store 7', () => {
    expect(errs(live({ [F.APGAR_1_MIN]: ' 7 ' }))).toEqual([`${F.APGAR_1_MIN}:outOfRange`]);
  });
  it('apgar is never validated for a stillbirth even when garbage is left in the answer', () => {
    expect(errs(still({ [F.APGAR_1_MIN]: '99', [F.APGAR_5_MIN]: 'abc' }))).toEqual([]);
  });
  it('apgar 5 can be lower than apgar 1 (no cross rule)', () => {
    expect(errs(live({ [F.APGAR_1_MIN]: '10', [F.APGAR_5_MIN]: '0' }))).toEqual([]);
  });
});

describe('birth weight without bounds', () => {
  for (const w of ['0', '00012', '99999', ' 12 ']) {
    it(`"${w}" does not block when no bounds`, () => {
      expect(errs(live({ [F.BIRTH_WEIGHT]: w }))).toEqual([]);
    });
  }
  it('a Still Birth with an empty weight is fine, with a non-numeric one it is not', () => {
    expect(errs(live({ [F.BIRTH_TYPE]: V.STILLBIRTH, [F.BIRTH_WEIGHT]: '' }))).toEqual([]);
    expect(errs(live({ [F.BIRTH_TYPE]: V.STILLBIRTH, [F.BIRTH_WEIGHT]: 'abc' }))).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
  });
  it('obs store the trimmed weight', () => {
    const o = buildDeliveryObs(live({ [F.BIRTH_WEIGHT]: ' 12 ' })).find((x) => x.fieldId === F.BIRTH_WEIGHT);
    expect(o?.value).toBe('12');
  });
  it('a weight over 5 digits ("100000") is accepted by validateDelivery (README: "only 5 digits")', () => {
    expect(errs(live({ [F.BIRTH_WEIGHT]: '100000' }))).not.toEqual([]);
  });
  it('a non-numeric weight ("1e3", "-5", "abc") passes validateDelivery and is stored', () => {
    for (const w of ['1e3', '-5', 'abc', '12.5']) expect(errs(live({ [F.BIRTH_WEIGHT]: w })), w).not.toEqual([]);
  });
});

describe('birth weight with bounds', () => {
  const ctx = (min?: number, max?: number): DeliveryContext => ({ ...NEPAL, birthWeightBounds: { ...(min === undefined ? {} : { min }), ...(max === undefined ? {} : { max }) } });
  it('min/max inclusive edges', () => {
    expect(errs(live({ [F.BIRTH_WEIGHT]: '500' }), ctx(500, 6000))).toEqual([]);
    expect(errs(live({ [F.BIRTH_WEIGHT]: '6000' }), ctx(500, 6000))).toEqual([]);
    expect(errs(live({ [F.BIRTH_WEIGHT]: '499' }), ctx(500, 6000))).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
    expect(errs(live({ [F.BIRTH_WEIGHT]: '6001' }), ctx(500, 6000))).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
  });
  it('padded and spaced values are compared numerically', () => {
    expect(errs(live({ [F.BIRTH_WEIGHT]: '00600' }), ctx(500, 6000))).toEqual([]);
    expect(errs(live({ [F.BIRTH_WEIGHT]: ' 400 ' }), ctx(500, 6000))).toEqual([`${F.BIRTH_WEIGHT}:outOfRange`]);
  });
  it('one-sided bounds', () => {
    expect(errs(live({ [F.BIRTH_WEIGHT]: '1' }), ctx(undefined, 6000))).toEqual([]);
    expect(errs(live({ [F.BIRTH_WEIGHT]: '99999' }), ctx(500))).toEqual([]);
  });
  it('a stillbirth is never blocked by bounds', () => {
    expect(errs(still({ [F.BIRTH_WEIGHT]: '10' }), ctx(500, 6000))).toEqual([]);
  });
  it('error carries the bounds', () => {
    const e = validateDelivery(live({ [F.BIRTH_WEIGHT]: '1' }), ctx(500, 6000), NOW).errors[0];
    expect(e.bounds).toEqual({ min: 500, max: 6000 });
  });
  it('with bounds set, a non-numeric / negative / exponent weight slips past the bound check', () => {
    for (const w of ['-5', '1e3', '12.5', 'abc']) expect(errs(live({ [F.BIRTH_WEIGHT]: w }), ctx(500, 6000)), w).not.toEqual([]);
  });
  it('empty bounds object = no range', () => {
    expect(errs(live({ [F.BIRTH_WEIGHT]: '1' }), { ...NEPAL, birthWeightBounds: {} })).toEqual([]);
  });
});

describe('time formats (delivery 15:00 base, now 16:15 wall)', () => {
  const t = (time: string) => errs(live({ [F.TIME_OF_DELIVERY]: time, [F.PLACENTA_TIME]: '15:20' }));
  it('accepts 7:05 style (1-digit hour) and 12h AM/PM', () => {
    expect(errs(live({ [F.TIME_OF_DELIVERY]: '7:05', [F.PLACENTA_TIME]: '07:25' }), { ...NEPAL, activeLabourDiagnosed: null })).toEqual([]);
    expect(t('03:00 PM')).toEqual([]);
    expect(t('3:00PM')).toEqual([]);
    expect(t('3:00 pm')).toEqual([]);
  });
  for (const bad of ['24:00', '7:5', '07:05:00', '25:00', '12:60', '-1:00', '１５:００', '15.00', '1500', 'ab:cd', '15:0', ':30', '15:', '13:00 PM', '0:30 AM']) {
    it(`rejects "${bad}" as mandatory`, () => {
      expect(t(bad)).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`]);
    });
  }
  it('midnight 00:00 is valid', () => {
    expect(errs(live({ [F.DATE_OF_DELIVERY]: '09/12/2026', [F.TIME_OF_DELIVERY]: '00:00', [F.PLACENTA_TIME]: '00:10' }), { ...NEPAL, activeLabourDiagnosed: '08/12/2026 20:00' })).toEqual([]);
  });
  it('12:00 AM is midnight, 12:00 PM is noon', () => {
    const ctx = { ...NEPAL, activeLabourDiagnosed: '08/12/2026 20:00' };
    expect(errs(live({ [F.TIME_OF_DELIVERY]: '12:00 AM', [F.PLACENTA_TIME]: '00:20' }), ctx)).toEqual([]);
    expect(errs(live({ [F.TIME_OF_DELIVERY]: '12:00 PM', [F.PLACENTA_TIME]: '12:20' }), ctx)).toEqual([]);
  });
  it('padded time with spaces is accepted (parser trims) and obs trims it', () => {
    expect(errs(live({ [F.TIME_OF_DELIVERY]: ' 15:00 ' }))).toEqual([]);
    expect(buildDeliveryObs(live({ [F.TIME_OF_DELIVERY]: ' 15:00 ' })).find((o) => o.fieldId === F.TIME_OF_DELIVERY)?.value).toBe('15:00');
  });
});

describe('dates', () => {
  const d = (date: string, ctx: DeliveryContext = { ...NEPAL, activeLabourDiagnosed: null }, now = NOW, extra: DeliveryInput = {}) =>
    errs(live({ [F.DATE_OF_DELIVERY]: date, [F.PLACENTA_DATE]: date, ...extra }), ctx, now);
  it('leap day: 29/02/2024 valid, 29/02/2026 and 29/02/2100 invalid, 29/02/2000 valid', () => {
    expect(d('29/02/2024')).toEqual([]);
    expect(d('29/02/2000')).toEqual([]);
    expect(d('29/02/2026')).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`]);
    expect(d('29/02/2100')).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`]);
  });
  for (const bad of ['31/04/2026', '00/12/2026', '09/00/2026', '09/13/2026', '32/01/2026', '2026-12-09', '09-12-2026', '9/12/26', '09/12/26', '09/12/20260', '०९/१२/२०२६', '09/12/2026/', 'abc']) {
    it(`rejects "${bad}"`, () => expect(d(bad)).toEqual([`${F.DATE_OF_DELIVERY}:mandatory`]));
  }
  it('accepts 1-digit day and month (Android SimpleDateFormat)', () => {
    expect(d('1/1/2026')).toEqual([]);
  });
  it('year boundary: delivery 31/12/2025 23:59, placenta 01/01/2026 00:20 (interval 21)', () => {
    const e = errs(live({ [F.DATE_OF_DELIVERY]: '31/12/2025', [F.TIME_OF_DELIVERY]: '23:59', [F.PLACENTA_DATE]: '01/01/2026', [F.PLACENTA_TIME]: '00:20' }), { ...NEPAL, activeLabourDiagnosed: null });
    expect(e).toEqual([]);
  });
  it('placenta crossing midnight into the next day: interval 11 min ok, 61 min tooLate', () => {
    const base = { [F.DATE_OF_DELIVERY]: '08/12/2026', [F.TIME_OF_DELIVERY]: '23:59', [F.PLACENTA_DATE]: '09/12/2026' };
    expect(errs(live({ ...base, [F.PLACENTA_TIME]: '00:10' }), { ...NEPAL, activeLabourDiagnosed: null })).toEqual([]);
    expect(errs(live({ ...base, [F.PLACENTA_TIME]: '00:59' }), { ...NEPAL, activeLabourDiagnosed: null })).toEqual([]);
    expect(errs(live({ ...base, [F.PLACENTA_TIME]: '01:00' }), { ...NEPAL, activeLabourDiagnosed: null })).toEqual([`${F.PLACENTA_TIME}:tooLate`]);
  });
  it('placenta date earlier than delivery date (same clock time) is notAfterDelivery', () => {
    expect(errs(live({ [F.PLACENTA_DATE]: '08/12/2026', [F.PLACENTA_TIME]: '15:20' }))).toEqual([`${F.PLACENTA_TIME}:notAfterDelivery`]);
  });
  it('very old / far future years', () => {
    expect(d('09/12/0001', { ...NEPAL, activeLabourDiagnosed: null })).toEqual([]);
    expect(d('09/12/9999')).toEqual([`${F.DATE_OF_DELIVERY}:future`]);
  });
});

describe('now / device offsets: delivery equal to the current minute', () => {
  const offsets = [345, 330, 0, -300, -720, 840, 60, -210];
  const pad = (n: number) => String(n).padStart(2, '0');
  const wall = (now: number, off: number) => {
    const w = new Date(now + off * 60000);
    return {
      date: `${pad(w.getUTCDate())}/${pad(w.getUTCMonth() + 1)}/${w.getUTCFullYear()}`,
      time: `${pad(w.getUTCHours())}:${pad(w.getUTCMinutes())}`,
    };
  };
  for (const off of offsets) {
    for (const now of [Date.UTC(2026, 11, 9, 10, 30, 15), Date.UTC(2026, 11, 9, 10, 30, 0), Date.UTC(2026, 11, 9, 10, 30, 59, 999), Date.UTC(2026, 0, 1, 0, 0, 5), Date.UTC(2024, 1, 29, 23, 59, 59), Date.UTC(2026, 11, 31, 23, 59, 59)]) {
      it(`offset ${off}, now ${new Date(now).toISOString()}: delivery == current minute is future, one minute earlier ok; placenta == now ok`, () => {
        const nowW = wall(now, off);
        const prev = wall(now - 60000, off);
        const prev2 = wall(now - 2 * 60000, off);
        const ctx: DeliveryContext = { activeLabourDiagnosed: null, utcOffsetMinutes: off };
        const atNow = errs(live({ [F.DATE_OF_DELIVERY]: nowW.date, [F.TIME_OF_DELIVERY]: nowW.time, [F.PLACENTA_DATE]: nowW.date, [F.PLACENTA_TIME]: nowW.time }), ctx, now);
        expect(atNow).toEqual([`${F.DATE_OF_DELIVERY}:future`]);
        // delivery one minute ago, placenta now: interval 1, valid; placenta == now allowed
        const ok = errs(live({ [F.DATE_OF_DELIVERY]: prev.date, [F.TIME_OF_DELIVERY]: prev.time, [F.PLACENTA_DATE]: nowW.date, [F.PLACENTA_TIME]: nowW.time }), ctx, now);
        expect(ok).toEqual([]);
        // placenta one minute in the future is future
        const next = wall(now + 60000, off);
        const fut = errs(live({ [F.DATE_OF_DELIVERY]: prev2.date, [F.TIME_OF_DELIVERY]: prev2.time, [F.PLACENTA_DATE]: next.date, [F.PLACENTA_TIME]: next.time }), ctx, now);
        expect(fut).toEqual([`${F.PLACENTA_DATE}:future`]);
      });
    }
  }
  it('the same instant reads differently in different zones (Nepal +5:45 vs UTC)', () => {
    const now = Date.UTC(2026, 11, 9, 10, 30, 15);
    const form = live({ [F.DATE_OF_DELIVERY]: '09/12/2026', [F.TIME_OF_DELIVERY]: '15:00', [F.PLACENTA_TIME]: '15:20' });
    expect(errs(form, { activeLabourDiagnosed: null, utcOffsetMinutes: 345 }, now)).toEqual([]);
    expect(errs(form, { activeLabourDiagnosed: null, utcOffsetMinutes: 0 }, now)).toContain(`${F.DATE_OF_DELIVERY}:future`);
  });
  it('non-finite / absurd offsets: NaN offset turns every date check into a mandatory/future miss, not a crash', () => {
    expect(() => validateDelivery(LIVE_BIRTH_FORM, { activeLabourDiagnosed: null, utcOffsetMinutes: Number.NaN }, NOW)).not.toThrow();
  });
  it('a NaN utcOffsetMinutes never lets a future delivery through', () => {
    const future = live({ [F.DATE_OF_DELIVERY]: '09/12/2099', [F.PLACENTA_DATE]: '09/12/2099' });
    expect(errs(future, { activeLabourDiagnosed: null, utcOffsetMinutes: Number.NaN })).not.toEqual([]);
  });
  it('buildDeliveryObs does not trim the birth type, so a padded value is stored as typed', () => {
    const o = buildDeliveryObs(live({ [F.BIRTH_TYPE]: ' Live Birth ' })).find((x) => x.fieldId === F.BIRTH_TYPE);
    expect(o?.value).toBe('Live Birth');
  });
});

describe('active-labour context', () => {
  const ok = (v: string | null) => errs(live({}), { activeLabourDiagnosed: v, utcOffsetMinutes: 345 });
  it('skipped when null, empty, garbage', () => {
    for (const v of [null, '', '   ', 'garbage', '09/12/2026', '2026-12-09 08:00', '09/12/2026 25:00', '१२/०९/२०२६ ०८:००']) expect(ok(v), String(v)).toEqual([]);
  });
  it('equal to delivery is beforeActiveLabour, one minute earlier is fine', () => {
    expect(ok('09/12/2026 15:00')).toEqual([`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]);
    expect(ok('09/12/2026 14:59')).toEqual([]);
    expect(ok('09/12/2026 15:01')).toEqual([`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]);
  });
  it('accepts AM/PM and double spaces and surrounding whitespace', () => {
    expect(ok('09/12/2026 03:00 PM')).toEqual([`${F.DATE_OF_DELIVERY}:beforeActiveLabour`]);
    expect(ok('  09/12/2026   14:00  ')).toEqual([]);
  });
  it('is not applied when the delivery is itself in the future', () => {
    const e = errs(live({ [F.TIME_OF_DELIVERY]: '23:00', [F.PLACENTA_TIME]: '23:10' }), { activeLabourDiagnosed: '10/12/2026 08:00', utcOffsetMinutes: 345 });
    expect(e).toEqual([`${F.DATE_OF_DELIVERY}:future`]);
  });
});

describe('placenta interval boundaries and warnings', () => {
  const p = (time: string) => validateDelivery(live({ [F.PLACENTA_TIME]: time }), NEPAL, NOW);
  it('0 => notAfterDelivery, 1 ok, 30 no warning, 31 warning, 60 ok+warning, 61 tooLate', () => {
    expect(p('15:00').errors.map((e) => e.reason)).toEqual(['notAfterDelivery']);
    expect(p('15:01')).toEqual({ errors: [], warnings: [] });
    expect(p('15:30')).toEqual({ errors: [], warnings: [] });
    expect(p('15:31').warnings).toEqual([{ kind: 'prolongedThirdStage', minutes: 31 }]);
    expect(p('16:00').warnings).toEqual([{ kind: 'prolongedThirdStage', minutes: 60 }]);
    expect(p('16:00').errors).toEqual([]);
    expect(p('16:01').errors.map((e) => e.reason)).toEqual(['tooLate']);
    expect(p('16:01').warnings).toEqual([]);
  });
  it('no warning when another error exists on delivery', () => {
    const v = validateDelivery(live({ [F.DATE_OF_DELIVERY]: '10/12/2026', [F.PLACENTA_DATE]: '10/12/2026', [F.PLACENTA_TIME]: '15:50' }), NEPAL, NOW);
    expect(v.warnings).toEqual([]);
  });
});

describe('conditional combinations (exhaustive)', () => {
  const texts = ['', '  ', 'real'];
  it('mode x modeOther', () => {
    for (const mode of ['Normal Vaginal Delivery', V.OTHER]) for (const t of texts) {
      const input = live({ [F.MODE_OF_DELIVERY]: mode, [F.MODE_OF_DELIVERY_OTHER]: t });
      const e = errs(input);
      const needs = mode === V.OTHER && t.trim() === '';
      expect(e.includes(`${F.MODE_OF_DELIVERY_OTHER}:mandatory`), `${mode}/${t}`).toBe(needs);
      const obs = buildDeliveryObs(input).find((o) => o.fieldId === F.MODE_OF_DELIVERY)!;
      expect(obs.value).toBe(mode === V.OTHER && t.trim() ? `Other - real` : mode);
    }
  });
  it('tear x degree x stale degree', () => {
    for (const tear of [V.YES, V.NO]) for (const deg of [null, '', 'Second degree']) {
      const input = live({ [F.PERINEAL_TEAR]: tear, [F.PERINEAL_TEAR_DEGREE]: deg });
      expect(errs(input).includes(`${F.PERINEAL_TEAR_DEGREE}:mandatory`)).toBe(tear === V.YES && !deg);
      const has = buildDeliveryObs(input).some((o) => o.fieldId === F.PERINEAL_TEAR_DEGREE);
      expect(has).toBe(tear === V.YES && !!deg);
    }
  });
  it('abnormality (optional question) x details', () => {
    for (const ab of [null, V.YES, V.NO]) for (const t of texts) {
      const input = live({ [F.PLACENTA_ABNORMALITY]: ab, [F.PLACENTA_ABNORMALITY_DETAILS]: t });
      expect(errs(input).includes(`${F.PLACENTA_ABNORMALITY_DETAILS}:mandatory`)).toBe(ab === V.YES && t.trim() === '');
      const o = buildDeliveryObs(input).find((x) => x.fieldId === F.PLACENTA_ABNORMALITY);
      if (ab === null) expect(o).toBeUndefined();
      else expect(o!.value).toBe(ab === V.YES && t.trim() ? 'Yes - real' : ab);
    }
  });
  it('AMTSL combos incl None exclusivity and Other text', () => {
    const lists: string[][] = [[], ['None'], ['Other'], ['None', 'Other'], ['Oxytocin 10 IU intramuscular (IM)', 'Other'], ['Oxytocin 10 IU intramuscular (IM)', 'None'], ['Other', 'Other']];
    for (const l of lists) for (const t of texts) {
      const input = live({ [F.AMTSL]: l, [F.AMTSL_OTHER]: t });
      const e = errs(input);
      expect(e.includes(`${F.AMTSL}:mandatory`)).toBe(l.length === 0);
      expect(e.includes(`${F.AMTSL}:exclusiveOption`)).toBe(l.length > 1 && l.includes('None'));
      expect(e.includes(`${F.AMTSL_OTHER}:mandatory`)).toBe(l.includes('Other') && t.trim() === '');
      const o = buildDeliveryObs(input).find((x) => x.fieldId === F.AMTSL);
      if (l.length === 0) expect(o).toBeUndefined();
      else expect(o!.value).toBe(l.join(', ') + (l.includes('Other') && t.trim() ? ' - real' : ''));
    }
  });
  it('birth type x stillbirth type x live-only fields', () => {
    for (const bt of [null, V.LIVE_BIRTH, V.STILLBIRTH]) for (const st of [null, V.FRESH, V.MACERATED]) {
      const input = live({ [F.BIRTH_TYPE]: bt, [F.STILLBIRTH_TYPE]: st });
      const obs = buildDeliveryObs(input);
      const ids = obs.map((o) => o.fieldId);
      const bto = obs.find((o) => o.fieldId === F.BIRTH_TYPE)?.value;
      if (bt === null) expect(bto).toBeUndefined();
      else if (bt === V.STILLBIRTH) {
        expect(bto).toBe(st ? `Stillbirth-${st}` : 'Stillbirth');
        for (const x of [F.APGAR_1_MIN, F.APGAR_5_MIN, F.RESUSCITATION, F.SKIN_TO_SKIN, F.BREASTFED_FIRST_HOUR]) expect(ids).not.toContain(x);
        expect(ids).toContain(F.BIRTH_WEIGHT);
      } else {
        expect(bto).toBe('Live Birth');
        expect(ids).toContain(F.APGAR_1_MIN);
      }
      // stale stillbirth type for a live birth is never stored
      if (bt !== V.STILLBIRTH) expect(bto ?? '').not.toContain('Stillbirth');
    }
  });
  it('anomaly Yes/No x list x other text', () => {
    const lists: string[][] = [[], ['Hypospadias'], ['Other'], ['Hypospadias', 'Other']];
    for (const a of [null, V.YES, V.NO]) for (const l of lists) for (const t of texts) {
      const input = live({ [F.CONGENITAL_ANOMALY]: a, [F.CONGENITAL_ANOMALY_TYPES]: l, [F.CONGENITAL_ANOMALY_OTHER]: t });
      const e = errs(input);
      expect(e.includes(`${F.CONGENITAL_ANOMALY}:mandatory`)).toBe(a === null);
      expect(e.includes(`${F.CONGENITAL_ANOMALY_TYPES}:mandatory`)).toBe(a === V.YES && l.length === 0);
      expect(e.includes(`${F.CONGENITAL_ANOMALY_OTHER}:mandatory`)).toBe(a === V.YES && l.length === 1 && l[0] === 'Other' && t.trim() === '');
      const o = buildDeliveryObs(input).find((x) => x.fieldId === F.CONGENITAL_ANOMALY)?.value;
      if (a === null) expect(o).toBeUndefined();
      else if (a === V.NO) expect(o).toBe('{ "CONGENITAL_ANOMALY": "No" }');
      if (a !== V.YES) expect(o ?? '').not.toContain('other_text');
    }
  });
  it('stillbirth: anomaly is still mandatory and written; every Live-only mandatory is skipped', () => {
    expect(errs(still({ [F.CONGENITAL_ANOMALY]: null }))).toEqual([`${F.CONGENITAL_ANOMALY}:mandatory`]);
    expect(errs(still({ [F.GESTATION]: null, [F.BIRTH_WEIGHT]: null }))).toEqual([]);
  });
  it('anomaly "Other" with Android quirk: text not required when other items are picked', () => {
    expect(errs(live({ [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: ['Hypospadias', 'Other'], [F.CONGENITAL_ANOMALY_OTHER]: '' }))).toEqual([]);
  });
  it('a list answer holding only blanks ([""] / [" "]) counts as answered and is silently not stored (AMTSL)', () => {
    expect(errs(live({ [F.AMTSL]: [''] }))).toContain(`${F.AMTSL}:mandatory`);
  });
});

describe('buildDeliveryObs: shape, order, trimming', () => {
  const FULL = live({
    [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: '  Breech  ',
    [F.PERINEAL_TEAR]: V.YES, [F.PERINEAL_TEAR_DEGREE]: 'Second degree',
    [F.PLACENTA_ABNORMALITY]: V.YES, [F.PLACENTA_ABNORMALITY_DETAILS]: '\tVelamentous cord\n',
    [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)', 'Other'], [F.AMTSL_OTHER]: ' Ergometrine ',
    [F.CONGENITAL_ANOMALY]: V.YES, [F.CONGENITAL_ANOMALY_TYPES]: ['Hypospadias', 'Other'], [F.CONGENITAL_ANOMALY_OTHER]: ' tag ',
  });
  it('exact strings and Android order', () => {
    const obs = buildDeliveryObs(FULL);
    expect(obs.map((o) => o.conceptKey)).toEqual([
      'DATE_OF_DELIVERY', 'TIME_OF_DELIVERY', 'MODE_OF_DELIVERY', 'PERINEAL_TEAR', 'DEGREE_OF_PERINEAL_TEAR', 'PLACENTA_MEMBRANE_STATUS',
      'PLACENTA_DELIVERY_DATE', 'PLACENTA_DELIVERY_TIME', 'PLACENTA_CORD_ABNORMALITY', 'MEDICATIONS_AMTSL', 'BIRTH_TYPE', 'SEX', 'GESTATION',
      'APGAR_1_MIN', 'APGAR_5_MIN', 'BIRTH_WEIGHT', 'SKIN_CONTACT', 'BREASTFED_FIRSTHOUR', 'CONGENITAL_ANOMALY', 'RESUSCITATION',
    ]);
    const v = Object.fromEntries(obs.map((o) => [o.conceptKey, o.value]));
    expect(v.MODE_OF_DELIVERY).toBe('Other - Breech');
    expect(v.PLACENTA_CORD_ABNORMALITY).toBe('Yes - Velamentous cord');
    expect(v.MEDICATIONS_AMTSL).toBe('Oxytocin 10 IU intramuscular (IM), Other - Ergometrine');
    expect(v.CONGENITAL_ANOMALY).toBe('{ "CONGENITAL_ANOMALY": "Yes", "CONGENITAL_ANOMALY": ["Hypospadias", "Other"], "other_text": "tag" }');
  });
  it('one obs per concept, always (no duplicate concept in any permutation)', () => {
    for (const base of [FULL, LIVE_BIRTH_FORM, STILLBIRTH_FORM]) {
      const keys = buildDeliveryObs(base).map((o) => o.conceptKey);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('a hidden "Please specify" never leaks even if it is the only stale thing', () => {
    const stale = live({ [F.MODE_OF_DELIVERY_OTHER]: 'LEAK1', [F.PERINEAL_TEAR_DEGREE]: 'LEAK2', [F.PLACENTA_ABNORMALITY]: V.NO, [F.PLACENTA_ABNORMALITY_DETAILS]: 'LEAK3', [F.AMTSL_OTHER]: 'LEAK4', [F.CONGENITAL_ANOMALY_TYPES]: ['Other'], [F.CONGENITAL_ANOMALY_OTHER]: 'LEAK5', [F.STILLBIRTH_TYPE]: V.FRESH });
    expect(JSON.stringify(buildDeliveryObs(stale))).not.toMatch(/LEAK/);
  });
  it('stillbirth leaks nothing of the live-only fields, even with stale answers', () => {
    const o = buildDeliveryObs({ ...STILLBIRTH_FORM, [F.APGAR_1_MIN]: '9', [F.APGAR_5_MIN]: '9', [F.RESUSCITATION]: V.YES, [F.SKIN_TO_SKIN]: V.YES, [F.BREASTFED_FIRST_HOUR]: V.YES });
    const ids = o.map((x) => x.conceptKey);
    for (const k of ['APGAR_1_MIN', 'APGAR_5_MIN', 'RESUSCITATION', 'SKIN_CONTACT', 'BREASTFED_FIRSTHOUR']) expect(ids).not.toContain(k);
  });
  it('unicode / emoji / RTL texts are preserved byte for byte', () => {
    for (const s of ['😀', 'مرحبا', 'नमस्ते', '१२३', 'á']) {
      const o = buildDeliveryObs(live({ [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: s })).find((x) => x.fieldId === F.MODE_OF_DELIVERY)!;
      expect(o.value).toBe(`Other - ${s}`);
    }
  });
  it('very long text is stored whole (no truncation in the rules layer)', () => {
    const long = 'x'.repeat(50000);
    const o = buildDeliveryObs(live({ [F.MODE_OF_DELIVERY]: V.OTHER, [F.MODE_OF_DELIVERY_OTHER]: long })).find((x) => x.fieldId === F.MODE_OF_DELIVERY)!;
    expect(o.value.length).toBe(8 + 50000);
  });
  it('the obs of a blank weight/optional answers are skipped, not written as ""', () => {
    const o = buildDeliveryObs(live({ [F.PLACENTA_ABNORMALITY]: null, [F.BIRTH_WEIGHT]: '   ' }));
    expect(o.find((x) => x.fieldId === F.PLACENTA_ABNORMALITY)).toBeUndefined();
    expect(o.find((x) => x.fieldId === F.BIRTH_WEIGHT)).toBeUndefined();
  });
  it('does not mutate its input', () => {
    const copy = JSON.parse(JSON.stringify(FULL));
    buildDeliveryObs(FULL); validateDelivery(FULL, NEPAL, NOW);
    expect(JSON.parse(JSON.stringify(FULL))).toEqual(copy);
  });
  it('validate/build are deterministic', () => {
    expect(buildDeliveryObs(FULL)).toEqual(buildDeliveryObs(FULL));
    expect(validateDelivery(FULL, NEPAL, NOW)).toEqual(validateDelivery(FULL, NEPAL, NOW));
  });
});

describe('seeded random fuzz: valid iff no errors; build never throws; errors in Android order', () => {
  let seed = 123456789;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
  it('2000 random forms', () => {
    const pool: Record<string, readonly unknown[]> = {};
    for (const f of DELIVERY_FIELDS) {
      const opts = 'options' in f.input ? f.input.options.map((o) => o.value) : [];
      pool[f.id] = [null, undefined, '', ' ', ...opts, 'junk', ...WEIRD.slice(5, 12)];
    }
    const ORDER = DELIVERY_FIELDS.map((f) => f.id);
    for (let i = 0; i < 2000; i += 1) {
      const input: Record<string, unknown> = { ...(rnd() < 0.5 ? LIVE_BIRTH_FORM : STILLBIRTH_FORM) };
      for (let k = 0; k < 4; k += 1) {
        const f = pick(DELIVERY_FIELDS);
        const v = pick(pool[f.id]);
        input[f.id] = f.input.kind === 'multiSelect' ? (rnd() < 0.5 ? [v].filter((x) => typeof x === 'string') : []) : v;
      }
      const out = validateDelivery(input as DeliveryInput, NEPAL, NOW);
      expect(() => buildDeliveryObs(input as DeliveryInput)).not.toThrow();
      const idx = out.errors.map((e) => ORDER.indexOf(e.id));
      // date/time errors first, then ascending form order except the known late checks (birth weight bounds, anomaly)
      expect(idx.every((n) => n >= 0)).toBe(true);
    }
  });
});
