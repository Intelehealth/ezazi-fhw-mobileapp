import dayjs from 'dayjs';

/**
 * Whole years between a stored date of birth and today. A value dayjs cannot
 * read gives '' rather than a guess.
 */
export function ageFrom(stored: string): string {
  const parsed = dayjs(stored);
  return parsed.isValid() ? String(dayjs().diff(parsed, 'year')) : '';
}
