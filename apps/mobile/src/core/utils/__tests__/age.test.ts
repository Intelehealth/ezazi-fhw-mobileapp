import dayjs from 'dayjs';

import { ageFrom } from '../age';

describe('ageFrom', () => {
  it('gives the whole years since the date of birth', () => {
    const bornTwentyEightYearsAgo = dayjs().subtract(28, 'year').format('YYYY-MM-DD');
    expect(ageFrom(bornTwentyEightYearsAgo)).toBe('28');
  });

  it('gives an empty string for a value dayjs cannot read', () => {
    expect(ageFrom('not a date')).toBe('');
  });
});
