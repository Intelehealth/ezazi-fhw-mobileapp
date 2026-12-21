import { checkGravida, parityExceedsAge } from '../admissionChecks';

describe('checkGravida', () => {
  it.each([
    ['', 'pregnancyDetails.errors.gravidaRequired'],
    ['-1', 'pregnancyDetails.errors.gravidaNegative'],
    ['21', 'pregnancyDetails.errors.gravidaMax'],
  ])('rejects %p', (gravida, expected) => {
    expect(checkGravida(gravida)).toBe(expected);
  });

  it.each(['1', '20', 'abc'])('accepts %p', (gravida) => {
    expect(checkGravida(gravida)).toBeNull();
  });
});

describe('parityExceedsAge', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 11, 13, 10, 0) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('allows up to age minus 12', () => {
    expect(parityExceedsAge('10', '4', '2000-12-13')).toBe(false); // age 26
  });

  it('trips one above it', () => {
    expect(parityExceedsAge('10', '5', '2000-12-13')).toBe(true);
  });

  it('counts the age from the last birthday', () => {
    expect(parityExceedsAge('10', '4', '2000-12-14')).toBe(true); // age 25
  });

  it('counts empty births and abortions as 0', () => {
    expect(parityExceedsAge('', '', '2000-12-13')).toBe(false);
  });

  it.each([null, '', 'not a date'])('treats a date of birth of %p as age 0', (dateOfBirth) => {
    expect(parityExceedsAge('0', '0', dateOfBirth)).toBe(true);
  });
});
