import { reviewDate, reviewTime } from '../reviewValues';

describe('reviewDate', () => {
  it('shows a stored date as day, short month and year', () => {
    expect(reviewDate('24/08/2026')).toBe('24 Aug 2026');
    expect(reviewDate('01/09/2026')).toBe('01 Sep 2026');
  });

  it('gives empty text for an empty value', () => {
    expect(reviewDate('')).toBe('');
  });

  it('gives empty text for a value that is not a real dd/MM/yyyy date', () => {
    expect(reviewDate('31/02/2026')).toBe('');
    expect(reviewDate('2026-09-01')).toBe('');
  });
});

describe('reviewTime', () => {
  it('drops the trailing space of a stored time', () => {
    expect(reviewTime('14:15 ')).toBe('14:15');
  });

  it('leaves a time without the space as it is', () => {
    expect(reviewTime('09:05')).toBe('09:05');
  });

  it('gives empty text for an empty value', () => {
    expect(reviewTime('')).toBe('');
  });
});
