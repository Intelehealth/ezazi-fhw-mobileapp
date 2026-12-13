import {
  MEMBRANE_OPTION_INTACT,
  MEMBRANE_OPTION_KNOWN,
  MEMBRANE_OPTION_UNKNOWN,
  NOT_APPLICABLE,
  NOT_APPLICABLE_FULL_TEXT,
  computeGravida,
  formatBedNumber,
  formatDoctor,
  formatMembraneRuptured,
  formatParity,
  formatTimestamp,
  parseCount,
} from '../admissionValues';

describe('formatParity', () => {
  it('joins births and abortions with a comma and no space', () => {
    expect(formatParity('2', '1')).toBe('2,1');
  });

  it('keeps empty counts as they are, as the legacy does', () => {
    expect(formatParity('', '')).toBe(',');
  });
});

describe('formatTimestamp', () => {
  it('puts one space between date and time and keeps the time trailing space', () => {
    expect(formatTimestamp('01/09/2026', '14:15 ')).toBe('01/09/2026 14:15 ');
  });

  it('gives a single space for two empty parts (the pack drops it as blank)', () => {
    expect(formatTimestamp('', '')).toBe(' ');
  });
});

describe('formatMembraneRuptured', () => {
  it('stores U for Unknown and I for Intact, whatever the date and time', () => {
    expect(formatMembraneRuptured(MEMBRANE_OPTION_UNKNOWN, '01/09/2026', '09:30 ')).toBe('U');
    expect(formatMembraneRuptured(MEMBRANE_OPTION_INTACT, '01/09/2026', '09:30 ')).toBe('I');
  });

  it('stores the date and time for Known', () => {
    expect(formatMembraneRuptured(MEMBRANE_OPTION_KNOWN, '01/09/2026', '09:30 ')).toBe(
      '01/09/2026 09:30 ',
    );
  });

  it('is case-sensitive: any other text takes the timestamp branch', () => {
    expect(formatMembraneRuptured('unknown', '', '')).toBe(' ');
  });

  it('gives a blank value when no choice is made (the pack drops it)', () => {
    expect(formatMembraneRuptured('', '', '')).toBe(' ');
  });
});

describe('formatDoctor', () => {
  it('joins the user uuid and the name with @#@', () => {
    expect(formatDoctor('doc-1', 'Asha Rao')).toBe('doc-1@#@Asha Rao');
  });

  it('stores the Not Applicable row as NA@#@Not Applicable', () => {
    expect(formatDoctor(NOT_APPLICABLE, NOT_APPLICABLE_FULL_TEXT)).toBe('NA@#@Not Applicable');
  });
});

describe('formatBedNumber', () => {
  it('stores NA for an empty bed number', () => {
    expect(formatBedNumber('')).toBe('NA');
  });

  it('keeps a typed bed number as it is', () => {
    expect(formatBedNumber('T5')).toBe('T5');
  });

  it('turns only exactly empty text into NA, as the legacy ifEmpty', () => {
    expect(formatBedNumber('  ')).toBe('  ');
  });
});

describe('parseCount', () => {
  it.each([
    ['07', 7],
    ['-3', -3],
    ['', 0],
    ['x', 0],
    ['1.5', 0],
  ])('reads %p as %p', (value, expected) => {
    expect(parseCount(value)).toBe(expected);
  });
});

describe('computeGravida', () => {
  it('gives 1 when both boxes are empty', () => {
    expect(computeGravida('', '')).toBe('1');
  });

  it('adds births, abortions and this pregnancy', () => {
    expect(computeGravida('2', '1')).toBe('4');
  });

  it('counts an empty box as 0', () => {
    expect(computeGravida('2', '')).toBe('3');
  });

  it('can go above 20 (the gravida rule, Step 51, catches it)', () => {
    expect(computeGravida('15', '8')).toBe('24');
  });
});
