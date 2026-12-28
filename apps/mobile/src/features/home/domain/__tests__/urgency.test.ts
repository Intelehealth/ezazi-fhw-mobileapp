import { RISK_SCORE } from '@ezazi/clinical-rules';
import { riskScore, sortByUrgency, urgencyLevel, type UrgencyLevel } from '../urgency';

describe('riskScore', () => {
  it('reads the stored risk as a number', () => {
    expect(riskScore('4.5')).toBe(4.5);
    expect(riskScore('2.0')).toBe(2);
  });

  // The legacy's Double.parseDouble throws on these, and the legacy counts them as 0.
  it('counts no value, a blank value and text that is not a number as 0', () => {
    expect(riskScore(null)).toBe(0);
    expect(riskScore('')).toBe(0);
    expect(riskScore('high')).toBe(0);
  });
});

describe('urgencyLevel', () => {
  // The package's base numbers: the legacy's 3.5 and 0.5.
  const BASE = RISK_SCORE;

  it('is 4 when the latest card is empty, whatever the risk', () => {
    expect(urgencyLevel(0, true, BASE)).toBe(4);
    expect(urgencyLevel(9, true, BASE)).toBe(4);
  });

  it('is 3 only when the risk is above 3.5', () => {
    expect(urgencyLevel(3.6, false, BASE)).toBe(3);
    expect(urgencyLevel(3.5, false, BASE)).toBe(2);
  });

  it('is 2 from 0.5 up to 3.5', () => {
    expect(urgencyLevel(0.5, false, BASE)).toBe(2);
    expect(urgencyLevel(3.5, false, BASE)).toBe(2);
  });

  it('is 1 below 0.5', () => {
    expect(urgencyLevel(0.4, false, BASE)).toBe(1);
    expect(urgencyLevel(0, false, BASE)).toBe(1);
  });

  // A client profile, or the admin config once it is turned on, may move the cut-offs.
  it('takes the high cut-off it is given', () => {
    expect(urgencyLevel(3.8, false, { highAbove: 4, mediumFrom: 0.5 })).toBe(2);
  });

  it('takes the medium cut-off it is given', () => {
    expect(urgencyLevel(0.6, false, { highAbove: 3.5, mediumFrom: 1 })).toBe(1);
  });
});

describe('sortByUrgency', () => {
  const row = (id: string, level: UrgencyLevel) => ({ id, level });
  const ids = (rows: { id: string }[]) => rows.map((entry) => entry.id);

  it('puts the highest level first', () => {
    expect(ids(sortByUrgency([row('a', 1), row('b', 3), row('c', 4), row('d', 2)]))).toEqual([
      'c',
      'b',
      'd',
      'a',
    ]);
  });

  // The rows come newest start first; the legacy's stable sort keeps that order in a level.
  it('keeps the given order inside a level', () => {
    const given = [row('a', 2), row('b', 4), row('c', 2), row('d', 4), row('e', 2)];

    expect(ids(sortByUrgency(given))).toEqual(['b', 'd', 'a', 'c', 'e']);
  });

  it('leaves the list it was given as it was', () => {
    const given = [row('a', 1), row('b', 4)];

    sortByUrgency(given);

    expect(ids(given)).toEqual(['a', 'b']);
  });
});
