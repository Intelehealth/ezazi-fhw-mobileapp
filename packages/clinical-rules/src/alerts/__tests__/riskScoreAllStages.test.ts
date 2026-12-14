import { describe, expect, it } from 'vitest';

import { computeVisitRisk, formatVisitRisk, type CervixReading, type RiskObs } from '../riskScore';
import { ALL_RISK_MAP } from '../../risk/riskMaps';
import type { RiskFieldId } from '../../risk/types';

/**
 * Android-parity matrix for the visit risk score over Stages 1, 2 and 4 (whitelabel-master 4a010a3).
 * Two literal ports, independent of the package:
 * - `ObsDAO.getLatestObsByVisitAndConcepts` (1374-1469), the stage-scoped read: when the visit's newest
 *   Stage card (by encounter time) is a `Stage3_*` card, only Stage3 cards and Stage3 SOS cards count;
 *   otherwise only Stage1/Stage2 cards and their SOS cards. Newest first (encounter time, then created
 *   date); one row per concept; rows with a blank comment or value skipped.
 * - `VisitAlertProcessor` 24-60 + `AlertScoreCalculator.calculateUpdated` 26-36 (Kotlin `trim().uppercase()`
 *   == "R" -> 1.0) + the BP pair (max) + cervix (+2) unless `isStage3Started`.
 * The concepts are named by the app constant (Android Params name where new), as the package does.
 */

// Android RiskConcepts.ALL_RISK_CONCEPTS (literal; Params names translated to the app constant names).
const ALL_RISK_CONCEPTS = new Set([
  'COMPANION', 'PAIN_RELIEF', 'ORAL_FLUID', 'POSTURE', 'BASELINE_FHR', 'FHR_DECELERATION', 'AMNIOTIC_FLUID',
  'FETAL_POSITION', 'CAPUT', 'MOULDING', 'PULSE', 'SYSTOLIC_BP', 'DIASTOLIC_BP', 'TEMPERATURE', 'URINE_PROTEIN',
  'URINE_ACETONE', 'CONTRACTIONS_PER_10MIN', 'DURATION_OF_CONTRACTION',
  'RESPIRATORY', 'BLOOD_LOSS_MOTHER', 'UTERUS_CONTRACTED_MOTHER', 'URINE_PASSED_MOTHER', 'HEMATOMA_MOTHER',
  'ONGOING_COMPLICATIONS_MOTHER', 'ASSESSMENT', 'PLAN_MOTHER',
  'GRUNTING_NEWBORN', 'CHEST_INDRAWING_NEWBORN', 'FAST_BREATHING_NEWBORN', 'RESPIRATORY_RATE_NEWBORN', 'SPO2_NEWBORN',
  'FEET_WARM_NEWBORN', 'TEMPERATURE_NEWBORN', 'SKIN_COLOR_NEWBORN', 'UC_OOZING_NEWBORN', 'SUCKING_FEEDING_NEWBORN',
  'ONGOING_COMPLICATIONS_NEWBORN', 'ASSESSMENT_NEWBORN', 'PLAN_NEWBORN',
]);

interface Row {
  readonly concept: string;
  readonly comment: string | null;
  readonly value: string;
  readonly card: string; // encounter type name: Stage1_Hour1_1, Stage3_Hour1_1, LCG_SOS
  readonly sosLabel?: string; // SOS_STAGE_HOUR value of an LCG_SOS card
  readonly at: number; // encounter_time
  readonly created?: number;
}

const javaTrim = (s: string) => {
  let a = 0;
  let b = s.length;
  while (a < b && s.charCodeAt(a) <= 32) a++;
  while (b > a && s.charCodeAt(b - 1) <= 32) b--;
  return s.slice(a, b);
};
const javaBlank = (s: string | null) => s === null || javaTrim(s) === '';

function androidLatest(rows: readonly Row[]): { concept: string; comment: string }[] {
  const stageCards = rows.filter((r) => r.card.startsWith('Stage')).sort((a, b) => b.at - a.at);
  const postpartum = stageCards.length > 0 && stageCards[0].card.startsWith('Stage3_');
  const admitted = (r: Row) =>
    postpartum
      ? r.card.startsWith('Stage3_') || (r.card === 'LCG_SOS' && (r.sosLabel ?? '').startsWith('Stage3_'))
      : r.card.startsWith('Stage1_') ||
        r.card.startsWith('Stage2_') ||
        (r.card === 'LCG_SOS' && /^Stage[12]_/.test(r.sosLabel ?? ''));
  const sorted = rows
    .filter((r) => ALL_RISK_CONCEPTS.has(r.concept) && admitted(r))
    .sort((a, b) => b.at - a.at || (b.created ?? 0) - (a.created ?? 0));
  const result = new Map<string, string>();
  for (const r of sorted) {
    if (result.has(r.concept) || javaBlank(r.comment) || javaBlank(r.value)) continue;
    result.set(r.concept, r.comment as string);
  }
  return [...result].map(([concept, comment]) => ({ concept, comment }));
}

// Kotlin trim(): Character.isWhitespace || isSpaceChar.
const isKotlinSpace = (ch: string) => {
  const c = ch.charCodeAt(0);
  return (c >= 9 && c <= 13) || (c >= 28 && c <= 31) || /\p{Zs}/u.test(ch) || c === 0x2028 || c === 0x2029;
};
const kotlinTrim = (s: string) => {
  let a = 0;
  let b = s.length;
  while (a < b && isKotlinSpace(s[a])) a++;
  while (b > a && isKotlinSpace(s[b - 1])) b--;
  return s.slice(a, b);
};
const calculateUpdated = (comment: string) => (kotlinTrim(comment).toUpperCase() === 'R' ? 1.0 : 0.0);

function androidCervix(cervix: readonly CervixReading[], now: number): number {
  if (cervix.length === 0) return 0;
  const sorted = [...cervix].sort((a, b) => a.at - b.at);
  const last = sorted[sorted.length - 1];
  if (!/^[+-]?\d+$/.test(last.value)) return 0;
  let start = last.at;
  for (let i = sorted.length - 2; i >= 0 && sorted[i].value === last.value; i--) start = sorted[i].at;
  const limit = ({ 9: 2.0, 8: 2.5, 7: 3.0, 6: 5.0, 5: 6.0 } as Record<number, number>)[Number(last.value)];
  return limit !== undefined && (now - start) / 3_600_000 >= limit ? 2.0 : 0.0;
}

function androidScore(latest: { concept: string; comment: string }[], cervix: CervixReading[], stage3: boolean, now: number) {
  const bp = new Set(['SYSTOLIC_BP', 'DIASTOLIC_BP']);
  let total = 0.0;
  latest.filter((o) => !bp.has(o.concept)).forEach((o) => { total += calculateUpdated(o.comment); });
  const bpScores = latest.filter((o) => bp.has(o.concept)).map((o) => calculateUpdated(o.comment));
  if (bpScores.length > 0) total += Math.max(...bpScores);
  if (!stage3) total += androidCervix(cervix, now);
  return total;
}

// The app's side: concept -> field (the package's maps), then computeVisitRisk.
const FIELD_OF_CONCEPT = new Map<string, RiskFieldId>(ALL_RISK_MAP.map((e) => [e.conceptKey, e.fieldId]));
const packageScore = (latest: { concept: string; comment: string }[], cervix: CervixReading[], stage3: boolean, now: number) =>
  computeVisitRisk(
    latest.flatMap(({ concept, comment }): RiskObs[] => {
      const fieldId = FIELD_OF_CONCEPT.get(concept);
      return fieldId ? [{ fieldId, comment }] : [];
    }),
    cervix,
    stage3,
    now,
  );

const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const t = (hoursAgo: number) => NOW - hoursAgo * HOUR;
const s1 = (concept: string, comment: string, hoursAgo: number, value = 'x'): Row => ({ concept, comment, value, card: 'Stage1_Hour1_1', at: t(hoursAgo) });
const s2 = (concept: string, comment: string, hoursAgo: number): Row => ({ concept, comment, value: 'x', card: 'Stage2_Hour1_1', at: t(hoursAgo) });
const s4 = (concept: string, comment: string, hoursAgo: number): Row => ({ concept, comment, value: 'x', card: 'Stage3_Hour1_1', at: t(hoursAgo) });

function both(rows: Row[], cervix: CervixReading[], stage3: boolean) {
  const latest = androidLatest(rows);
  return { android: androidScore(latest, cervix, stage3, NOW), pkg: packageScore(latest, cervix, stage3, NOW) };
}

describe('computeVisitRisk: Android parity matrix, Stages 1, 2 and 4', () => {
  const cases: { name: string; rows: Row[]; cervix?: CervixReading[]; stage3?: boolean; expected: number }[] = [
    { name: 'Stage 1 only: three reds', rows: [s1('COMPANION', 'R', 3), s1('BASELINE_FHR', 'R', 2), s1('URINE_PROTEIN', 'R', 1), s1('CAPUT', 'G', 1)], expected: 3 },
    { name: 'Stage 1: latest per concept wins (red then green = 0)', rows: [s1('PULSE', 'R', 3), s1('PULSE', 'G', 1)], expected: 0 },
    { name: 'Stage 2 reds count with Stage 1 ones', rows: [s1('POSTURE', 'R', 5), s2('FHR_DECELERATION', 'R', 1)], expected: 2 },
    { name: 'BP pair, both red: 1', rows: [s1('SYSTOLIC_BP', 'R', 1), s1('DIASTOLIC_BP', 'R', 1)], expected: 1 },
    { name: 'BP pair, one red: 1', rows: [s1('SYSTOLIC_BP', 'G', 1), s1('DIASTOLIC_BP', 'R', 1)], expected: 1 },
    { name: 'BP pair, none red: 0', rows: [s1('SYSTOLIC_BP', 'G', 1), s1('DIASTOLIC_BP', 'G', 1)], expected: 0 },
    {
      name: 'after delivery: postpartum reds count, Stage 1 reds are no longer read',
      rows: [s1('COMPANION', 'R', 6), s1('BASELINE_FHR', 'R', 6), s4('HEMATOMA_MOTHER', 'R', 1), s4('SPO2_NEWBORN', 'R', 1), s4('BLOOD_LOSS_MOTHER', 'G', 1)],
      stage3: true,
      expected: 2,
    },
    {
      name: 'after delivery: red postpartum systolic + red postpartum diastolic = 1; Stage 1 BP ignored',
      rows: [s1('DIASTOLIC_BP', 'R', 6), s4('SYSTOLIC_BP', 'R', 1), s4('DIASTOLIC_BP', 'G', 1)],
      stage3: true,
      expected: 1,
    },
    {
      name: 'after delivery: a red Stage 1 diastolic does not pair with a postpartum systolic',
      rows: [s1('DIASTOLIC_BP', 'R', 6), s4('SYSTOLIC_BP', 'G', 1)],
      stage3: true,
      expected: 0,
    },
    {
      name: 'shared concept: the mother pulse counts once (the postpartum obs, the newest)',
      rows: [s1('PULSE', 'R', 6), s4('PULSE', 'R', 1)],
      stage3: true,
      expected: 1,
    },
    {
      name: 'postpartum just started, nothing captured: 0, cervix ignored',
      rows: [s1('COMPANION', 'R', 6), s4('PULSE', '', 0.1)],
      cervix: [{ value: '7', at: t(8) }],
      stage3: true,
      expected: 0,
    },
    { name: 'before delivery: stalled cervix adds 2', rows: [s1('COMPANION', 'R', 6)], cervix: [{ value: '7', at: t(3) }], expected: 3 },
    {
      name: 'every newborn red counts once each',
      rows: ['GRUNTING_NEWBORN', 'CHEST_INDRAWING_NEWBORN', 'FAST_BREATHING_NEWBORN', 'RESPIRATORY_RATE_NEWBORN', 'SPO2_NEWBORN',
        'FEET_WARM_NEWBORN', 'TEMPERATURE_NEWBORN', 'SKIN_COLOR_NEWBORN', 'UC_OOZING_NEWBORN', 'SUCKING_FEEDING_NEWBORN',
        'ONGOING_COMPLICATIONS_NEWBORN'].map((c) => s4(c, 'R', 1)),
      stage3: true,
      expected: 11,
    },
    {
      name: 'every woman red counts once each, BP as one',
      rows: ['PULSE', 'SYSTOLIC_BP', 'DIASTOLIC_BP', 'TEMPERATURE', 'RESPIRATORY', 'BLOOD_LOSS_MOTHER', 'UTERUS_CONTRACTED_MOTHER',
        'URINE_PASSED_MOTHER', 'HEMATOMA_MOTHER', 'ONGOING_COMPLICATIONS_MOTHER'].map((c) => s4(c, 'R', 1)),
      stage3: true,
      expected: 9,
    },
    {
      name: 'a postpartum SOS card counts after delivery; a Stage 1 SOS card does not',
      rows: [
        s4('PULSE', 'G', 2),
        { concept: 'HEMATOMA_MOTHER', comment: 'R', value: 'YES', card: 'LCG_SOS', sosLabel: 'Stage3_Hour1_SOS1', at: t(1) },
        { concept: 'COMPANION', comment: 'R', value: 'N', card: 'LCG_SOS', sosLabel: 'Stage1_Hour3_SOS1', at: t(1) },
      ],
      stage3: true,
      expected: 1,
    },
    { name: 'unknown and empty comments score 0', rows: [s1('COMPANION', 'Y', 1), s1('POSTURE', 'G', 1), s1('CAPUT', '', 1)], expected: 0 },
    {
      name: "'r', ' R ', a no-break space and U+001F count, U+0001 and U+FEFF do not, as Kotlin trim().uppercase()",
      rows: [s1('COMPANION', 'r', 1), s1('POSTURE', ' R ', 1), s1('CAPUT', '\u00A0R', 1), s1('MOULDING', '\u0001R', 1)],
      expected: 3,
    },
    { name: 'U+001F is Kotlin whitespace: counts', rows: [s1('FETAL_POSITION', `${String.fromCharCode(0x1f)}R`, 1)], expected: 1 },
    { name: 'U+FEFF is not Kotlin whitespace: does not count', rows: [s1('URINE_ACETONE', `${String.fromCharCode(0xfeff)}R`, 1)], expected: 0 },
    {
      name: 'Assessment and Plan never carry a code, so they add nothing',
      rows: [s4('ASSESSMENT', '', 1), s4('PLAN_MOTHER', '', 1), s4('ASSESSMENT_NEWBORN', '', 1), s4('PLAN_NEWBORN', '', 1)],
      stage3: true,
      expected: 0,
    },
  ];

  for (const c of cases) {
    it(c.name, () => {
      const { android, pkg } = both(c.rows, c.cervix ?? [], c.stage3 ?? false);
      expect(android).toBe(c.expected);
      expect(pkg).toBe(android);
    });
  }

  it('matches Android on 2,000 generated visits across all 39 risk concepts', () => {
    let seed = 7;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)];
    const concepts = [...ALL_RISK_CONCEPTS];
    for (let n = 0; n < 2000; n++) {
      const rows: Row[] = Array.from({ length: Math.floor(random() * 40) }, () => ({
        concept: pick(concepts),
        comment: pick(['R', 'G', '', null, ' r ', 'Y', '\u00A0R', 'R\n']),
        value: pick(['x', '', ' ']),
        card: pick(['Stage1_Hour1_1', 'Stage2_Hour2_3', 'Stage3_Hour1_1', 'Stage3_Hour2_1', 'LCG_SOS']),
        sosLabel: pick(['Stage1_Hour1_SOS1', 'Stage3_Hour1_SOS1']),
        at: t(random() * 20),
        created: Math.floor(random() * 1000),
      }));
      const cervix = Array.from({ length: Math.floor(random() * 4) }, () => ({ value: pick(['5', '7', '9', '10', 'P']), at: t(random() * 10) }));
      const stage3 = rows.some((r) => r.card === 'Stage3_Hour1_1');
      const { android, pkg } = both(rows, cervix, stage3);
      expect(pkg).toBe(android);
    }
  });

  it('a field given twice counts once (its first entry), as Android keeps one row per concept', () => {
    expect(computeVisitRisk([{ fieldId: 'pulse', comment: 'R' }, { fieldId: 'pulse', comment: 'R' }], [], true, NOW)).toBe(1);
    expect(computeVisitRisk([{ fieldId: 'pulse', comment: 'G' }, { fieldId: 'pulse', comment: 'R' }], [], true, NOW)).toBe(0);
  });

  it('weights come from the risk numbers: a profile or server redObs of 2 doubles every red, BP pair included', () => {
    const score = { redObs: 2, cervixStalled: 2, cervixLimitHoursByCm: { 7: 3 }, highAbove: 3.5, mediumFrom: 0.5 };
    const latest: RiskObs[] = [
      { fieldId: 'womanHematoma', comment: 'R' },
      { fieldId: 'systolicBp', comment: 'R' },
      { fieldId: 'diastolicBp', comment: 'R' },
    ];
    expect(computeVisitRisk(latest, [], true, NOW, score)).toBe(4);
    expect(formatVisitRisk(computeVisitRisk(latest, [], true, NOW))).toBe('2.0');
  });
});
