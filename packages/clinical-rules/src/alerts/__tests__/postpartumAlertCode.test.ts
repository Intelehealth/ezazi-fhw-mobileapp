import { describe, expect, it } from 'vitest';

import { getPostpartumAlertCode } from '../postpartumAlertCode';
import { POSTPARTUM_FIELD_ID, type PostpartumFieldId } from '../../constants';
import { POSTPARTUM_ALERT_THRESHOLDS } from '../../ranges/postpartum';
import { POSTPARTUM_RISK_FIELD_IDS } from '../../risk/riskMaps';

// A literal port of Android PartogramAlertEngine.getStage3AlertName + isOngoingComplicationYes
// (whitelabel-master 4a010a3, lines 394-532), independent of the package. It matches on Android's section
// and parameter NAMES. Java parsing: Integer.parseInt throws on anything but sign + ASCII digits in int
// range; Double.parseDouble trims (<= U+0020) and reads sign, NaN, Infinity, digits/point/exponent, f/d suffix.
class NumberFormatException extends Error {}
const javaInt = (s: string): number => {
  if (!/^[+-]?[0-9]+$/.test(s)) throw new NumberFormatException(s);
  const n = Number(s);
  if (n > 2147483647 || n < -2147483648) throw new NumberFormatException(s);
  return n;
};
const javaDouble = (raw: string): number => {
  let s = raw;
  while (s.length > 0 && s.charCodeAt(0) <= 32) s = s.slice(1);
  while (s.length > 0 && s.charCodeAt(s.length - 1) <= 32) s = s.slice(0, -1);
  const m = /^([+-]?)(NaN|Infinity|([0-9]+\.?[0-9]*|\.[0-9]+)([eE][+-]?[0-9]+)?[fFdD]?)$/.exec(s);
  if (!m) throw new NumberFormatException(raw);
  if (m[2] === 'NaN') return NaN;
  if (m[2] === 'Infinity') return m[1] === '-' ? -Infinity : Infinity;
  return Number(s.replace(/[fFdD]$/, ''));
};
const eqIc = (a: string, b: string) => a.length === b.length && a.toUpperCase() === b.toUpperCase();
const ongoingYes = (v: string): boolean => {
  if (v === '') return false;
  try {
    const json: unknown = JSON.parse(v);
    if (json === null || typeof json !== 'object' || Array.isArray(json)) return false; // JSONException
    const raw = (json as Record<string, unknown>)['any ongoing complication'];
    const text = raw === undefined ? '' : String(raw); // optString
    let a = 0;
    let b = text.length;
    while (a < b && text.charCodeAt(a) <= 32) a++;
    while (b > a && text.charCodeAt(b - 1) <= 32) b--;
    return eqIc('yes', text.slice(a, b));
  } catch {
    return false;
  }
};

function androidStage3(section: string, name: string, value: string | null): string {
  if (value === null || value === '') return '';
  let alert: string | null = null;
  const is = (...codes: string[]) => codes.some((c) => eqIc(value, c));
  try {
    if (eqIc(section, 'Woman Monitoring')) {
      if (eqIc(name, 'Pulse')) { const v = javaInt(value); alert = v < 60 || v >= 120 ? 'R' : 'G'; }
      else if (eqIc(name, 'Systolic BP')) { const v = javaInt(value); alert = v < 80 || v >= 140 ? 'R' : 'G'; }
      else if (eqIc(name, 'Diastolic BP')) { alert = javaInt(value) >= 90 ? 'R' : 'G'; }
      else if (eqIc(name, 'Temperature (°F)')) { const v = javaDouble(value); alert = v < 95 || v >= 99.5 ? 'R' : 'G'; }
      else if (eqIc(name, 'Respiratory Rate (per min)')) { alert = javaInt(value) > 30 ? 'R' : 'G'; }
      else if (eqIc(name, 'Blood loss (ml)')) { alert = javaInt(value) >= 500 ? 'R' : 'G'; }
      else if (eqIc(name, 'Uterus contracted')) { alert = is('N', 'NO') ? 'R' : 'G'; }
      else if (eqIc(name, 'Urine passed in 2 hours')) { alert = is('N', 'NO') ? 'R' : 'G'; }
      else if (eqIc(name, 'Hematoma')) { alert = is('Y', 'YES') ? 'R' : 'G'; }
      else if (eqIc(name, 'Any signs of ongoing \ncomplications')) { alert = ongoingYes(value) ? 'R' : 'G'; }
    } else if (eqIc(section, 'Newborn Monitoring')) {
      if (['Grunting', 'Chest indrawing', 'Fast breathing', 'Colour of the skin (Cyanosed)', 'Umbilical cord oozing'].some((n) => eqIc(name, n))) {
        alert = is('Y', 'YES') ? 'R' : 'G';
      } else if (eqIc(name, 'Respiratory Rate (per min)')) { alert = javaInt(value) > 60 ? 'R' : 'G'; }
      else if (eqIc(name, 'SPO2 (%)')) { alert = javaInt(value) < 92 ? 'R' : 'G'; }
      else if (eqIc(name, 'Feet (warm)')) { alert = is('N', 'NO') ? 'R' : 'G'; }
      else if (eqIc(name, 'Temperature (°F)')) { const v = javaDouble(value); alert = v < 97.7 || v > 99.5 ? 'R' : 'G'; }
      else if (eqIc(name, 'Suckling & Feeding')) { alert = is('N') ? 'R' : 'G'; }
      else if (eqIc(name, 'Any signs of ongoing \ncomplications')) { alert = ongoingYes(value) ? 'R' : 'G'; }
    }
  } catch (e) {
    if (!(e instanceof NumberFormatException)) throw e;
    alert = '';
  }
  return alert ?? '';
}

// Android's section and parameter names per field (PartogramConstants Params 89-109, getStage3SectionMap), literal.
const ANDROID: Record<PostpartumFieldId, [string, string]> = {
  pulse: ['Woman Monitoring', 'Pulse'],
  systolicBp: ['Woman Monitoring', 'Systolic BP'],
  diastolicBp: ['Woman Monitoring', 'Diastolic BP'],
  temperature: ['Woman Monitoring', 'Temperature (°F)'],
  womanRespiratoryRate: ['Woman Monitoring', 'Respiratory Rate (per min)'],
  womanBloodLoss: ['Woman Monitoring', 'Blood loss (ml)'],
  womanUterusContracted: ['Woman Monitoring', 'Uterus contracted'],
  womanUrinePassedIn2Hours: ['Woman Monitoring', 'Urine passed in 2 hours'],
  womanHematoma: ['Woman Monitoring', 'Hematoma'],
  womanComplicationSigns: ['Woman Monitoring', 'Any signs of ongoing \ncomplications'],
  assessment: ['Woman Monitoring', 'Assessment'],
  womanPlan: ['Woman Monitoring', 'Plan'],
  newbornGrunting: ['Newborn Monitoring', 'Grunting'],
  newbornChestIndrawing: ['Newborn Monitoring', 'Chest indrawing'],
  newbornFastBreathing: ['Newborn Monitoring', 'Fast breathing'],
  newbornRespiratoryRate: ['Newborn Monitoring', 'Respiratory Rate (per min)'],
  newbornSpo2: ['Newborn Monitoring', 'SPO2 (%)'],
  newbornFeetWarm: ['Newborn Monitoring', 'Feet (warm)'],
  newbornTemperature: ['Newborn Monitoring', 'Temperature (°F)'],
  newbornSkinCyanosed: ['Newborn Monitoring', 'Colour of the skin (Cyanosed)'],
  newbornUmbilicalCordOozing: ['Newborn Monitoring', 'Umbilical cord oozing'],
  newbornSucklingFeeding: ['Newborn Monitoring', 'Suckling & Feeding'],
  newbornComplicationSigns: ['Newborn Monitoring', 'Any signs of ongoing \ncomplications'],
  newbornAssessment: ['Newborn Monitoring', 'Assessment'],
  newbornPlan: ['Newborn Monitoring', 'Plan'],
};
const android = (id: PostpartumFieldId, value: string | null) => androidStage3(...ANDROID[id], value);

const json = (answer: unknown) => JSON.stringify({ 'any ongoing complication': answer, complications: 'Fever', 'other value': '' });

// Values every field is probed with: answers in both spellings and cases, numbers around every bound,
// decimals, Java-only number forms, malformed text, JSON shapes.
const PROBES: readonly string[] = [
  'Y', 'YES', 'Yes', 'y', 'yes', 'N', 'NO', 'No', 'n', 'no', 'Not yet breastfed', ' Y', 'Y ', 'YE', 'true',
  ...Array.from({ length: 701 }, (_, i) => String(i)),
  '-1', '+60', '0059', '2147483647', '2147483648', '-2147483649', '99999999999',
  '12.5', '60.0', ' 60', '60 ', '', '١٢٠', 'abc', '1e2',
  ...Array.from({ length: 300 }, (_, i) => (85 + i * 0.1).toFixed(1)),
  '97.7', '97.69', '99.5', '99.51', '95', '94.99', ' 99.5 ', '9.95e1', '98.6f', '98.6D', 'NaN', '-NaN', 'Infinity',
  '-Infinity', '.5', '5.', '+98', '0x1p6', '98,6',
  json('yes'), json('YES'), json(' Yes '), json('no'), json(''), json(true), json(1), json(null),
  '{"any ongoing complication":"yes"}', '{"any ongoing complication":"yes","any ongoing complication":"no"}',
  '{"Any Ongoing Complication":"yes"}', '["yes"]', 'null', '{}', '{not json', 'yes',
];

describe('getPostpartumAlertCode: parity with getStage3AlertName (Stage 4 = Android "stage 3")', () => {
  it('matches the Android port for every field and every probe value', () => {
    for (const id of POSTPARTUM_RISK_FIELD_IDS) {
      for (const value of PROBES) {
        if (value === '0x1p6') continue; // hexadecimal float: README deviation, checked below
        expect([id, value, getPostpartumAlertCode(id, value)]).toEqual([id, value, android(id, value)]);
      }
    }
  });

  it('has a port entry for every Stage 4 risk field, and nothing else', () => {
    expect([...POSTPARTUM_RISK_FIELD_IDS].sort()).toEqual(Object.keys(ANDROID).sort());
  });

  // One literal table per field, Android line cited: [red, green, no code].
  const TABLES: readonly [PostpartumFieldId, string, string[], string[], string[]][] = [
    [POSTPARTUM_FIELD_ID.WOMAN_PULSE, '417-421', ['59', '120', '200'], ['60', '119'], ['72.5', ' 72', '']],
    [POSTPARTUM_FIELD_ID.WOMAN_SYSTOLIC_BP, '423-427', ['79', '140'], ['80', '139'], ['1e2']],
    [POSTPARTUM_FIELD_ID.WOMAN_DIASTOLIC_BP, '429-433', ['90', '120'], ['89', '20'], ['x']],
    [POSTPARTUM_FIELD_ID.WOMAN_TEMPERATURE, '435-438', ['94.9', '99.5'], ['95', '99.4', ' 98.6 '], ['98,6']],
    [POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE, '440-444', ['31', '80'], ['30', '10', '9'], ['30.5']],
    [POSTPARTUM_FIELD_ID.WOMAN_BLOOD_LOSS, '446-450', ['500', '3000'], ['499', '0'], ['500ml']],
    [POSTPARTUM_FIELD_ID.WOMAN_UTERUS_CONTRACTED, '452-455', ['N', 'NO', 'no'], ['Y', 'YES', 'Not yet breastfed'], []],
    [POSTPARTUM_FIELD_ID.WOMAN_URINE_PASSED, '457-460', ['N', 'NO'], ['Y', 'YES'], []],
    [POSTPARTUM_FIELD_ID.WOMAN_HEMATOMA, '462-465', ['Y', 'YES', 'yes'], ['N', 'NO'], []],
    [POSTPARTUM_FIELD_ID.WOMAN_COMPLICATION_SIGNS, '467-470', [json('yes'), json(' YES ')], [json('no'), 'YES', '{bad'], []],
    [POSTPARTUM_FIELD_ID.WOMAN_ASSESSMENT, '526-529', [], [], ['Stable', 'R']],
    [POSTPARTUM_FIELD_ID.WOMAN_PLAN, '526-529', [], [], ['Observe']],
    [POSTPARTUM_FIELD_ID.NEWBORN_GRUNTING, '477-484', ['Y', 'YES'], ['N', 'NO'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_CHEST_INDRAWING, '477-484', ['Y', 'YES'], ['N', 'NO'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_FAST_BREATHING, '477-484', ['Y', 'YES'], ['N', 'NO'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_RESPIRATORY_RATE, '486-490', ['61', '98'], ['60', '30'], ['60.0']],
    [POSTPARTUM_FIELD_ID.NEWBORN_SPO2, '492-496', ['91', '30'], ['92', '100'], ['95%']],
    [POSTPARTUM_FIELD_ID.NEWBORN_FEET_WARM, '498-501', ['N', 'NO'], ['Y', 'YES'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_TEMPERATURE, '503-507', ['97.6', '99.6', '89.6'], ['97.7', '99.5', '98.6'], ['hot']],
    [POSTPARTUM_FIELD_ID.NEWBORN_SKIN_CYANOSED, '477-484', ['Y', 'YES'], ['N', 'NO'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_UMBILICAL_CORD_OOZING, '477-484', ['Y', 'YES'], ['N', 'NO'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_SUCKLING_FEEDING, '509-512', ['N', 'n'], ['NO', 'Y', 'Not yet breastfed'], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_COMPLICATION_SIGNS, '514-517', [json('yes')], [json('no'), json(true)], []],
    [POSTPARTUM_FIELD_ID.NEWBORN_ASSESSMENT, '526-529', [], [], ['Stable']],
    [POSTPARTUM_FIELD_ID.NEWBORN_PLAN, '526-529', [], [], ['Breastfeed']],
  ];

  for (const [id, line, red, green, none] of TABLES) {
    it(`${id} (PartogramAlertEngine.java:${line})`, () => {
      for (const v of red) expect([v, getPostpartumAlertCode(id, v)]).toEqual([v, 'R']);
      for (const v of green) expect([v, getPostpartumAlertCode(id, v)]).toEqual([v, 'G']);
      for (const v of none) expect([v, getPostpartumAlertCode(id, v)]).toEqual([v, '']);
    });
  }

  it('gives no code for an empty or missing value', () => {
    expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_HEMATOMA, '')).toBe('');
    expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_HEMATOMA, null)).toBe('');
    expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_HEMATOMA, undefined)).toBe('');
  });

  it('codes the mother respiratory rate by the engine (> 30), not the RiskConcepts text "<10 or >80" (decided 2026-12-14)', () => {
    expect(POSTPARTUM_ALERT_THRESHOLDS[POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE]).toEqual({
      above: 30,
      androidSource: 'PartogramAlertEngine.java:440-444',
    });
    expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE, '31')).toBe('R');
    expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_RESPIRATORY_RATE, '9')).toBe('G');
  });

  describe('deviations (README)', () => {
    it('a hexadecimal float is not read; Java Double.parseDouble reads 0x1p6 as 64', () => {
      expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_TEMPERATURE, '0x1p6')).toBe('');
    });

    it('lenient JSON Android org.json accepts is not read: single quotes and trailing text are "not yes"', () => {
      expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_COMPLICATION_SIGNS, "{'any ongoing complication':'yes'}")).toBe('G');
      expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_COMPLICATION_SIGNS, '{"any ongoing complication":"yes"} x')).toBe('G');
    });

    it('non-ASCII digits are not a number; Java Integer.parseInt reads them', () => {
      expect(getPostpartumAlertCode(POSTPARTUM_FIELD_ID.WOMAN_PULSE, '١٢٠')).toBe('');
    });
  });
});
