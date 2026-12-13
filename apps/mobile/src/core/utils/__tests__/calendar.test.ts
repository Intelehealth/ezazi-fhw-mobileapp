import { formatFieldDate } from '../calendar';

describe('formatFieldDate', () => {
  it.each([
    ['05/01/2026', '05-01-26'],
    ['31/12/1999', '31-12-99'],
  ])('shows %p as %p', (stored, shown) => {
    expect(formatFieldDate(stored)).toBe(shown);
  });

  it.each(['', '31/02/2026'])('shows nothing for %p', (stored) => {
    expect(formatFieldDate(stored)).toBe('');
  });
});
