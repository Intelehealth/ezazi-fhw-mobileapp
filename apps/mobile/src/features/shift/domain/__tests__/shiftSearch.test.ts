import { matchesQuery } from '../shiftSearch';

describe('matchesQuery', () => {
  it('matches every row when the query is blank', () => {
    expect(matchesQuery(['Priya Jadhav'], '')).toBe(true);
    expect(matchesQuery(['Priya Jadhav'], '   ')).toBe(true);
  });

  it('matches part of any field, whatever the case', () => {
    expect(matchesQuery(['Priya Jadhav', 'ID-1002AB-7'], 'jadh')).toBe(true);
    expect(matchesQuery(['Priya Jadhav', 'ID-1002AB-7'], '02ab')).toBe(true);
  });

  it('trims the query', () => {
    expect(matchesQuery(['Priya Jadhav'], '  priya ')).toBe(true);
  });

  it('skips a missing field and matches nothing else', () => {
    expect(matchesQuery(['Priya Jadhav', undefined], 'meena')).toBe(false);
  });

  // The legacy matches the joined text (SearchableAdapter.java:50-52), so a query may span fields.
  it('matches across fields, joined with spaces', () => {
    expect(matchesQuery(['Priya Jadhav', 'ID-1002AB-7', '12'], 'jadhav id-1002')).toBe(true);
    expect(matchesQuery(['Priya Jadhav', undefined, '12'], 'jadhav 12')).toBe(true);
  });
});
