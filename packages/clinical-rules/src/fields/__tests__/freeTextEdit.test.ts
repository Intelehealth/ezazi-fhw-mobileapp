import { describe, it, expect } from 'vitest';

import { strengthForEditing } from '../../storage/infusionJson';
import { filterFreeTextEdit } from '../textInput';

/** Android `FirstLetterUpperCaseInputFilter` runs on the inserted text only, upper-casing it at position 0 only. */
describe('filterFreeTextEdit (Supervisor Doctor, IV "Other")', () => {
  it('upper-cases the first letter typed into an empty box', () => {
    expect(filterFreeTextEdit('', 'd')).toBe('D');
    expect(filterFreeTextEdit('', 'dr rao')).toBe('Dr rao');
  });

  it('keeps what is typed after the first letter as typed', () => {
    expect(filterFreeTextEdit('D', 'Dr')).toBe('Dr');
    expect(filterFreeTextEdit('Dr', 'Dr ')).toBe('Dr ');
    expect(filterFreeTextEdit('Dr ', 'Dr r')).toBe('Dr r');
  });

  it('does not upper-case the next letter when the first one is deleted (Android: no source, nothing changes)', () => {
    expect(filterFreeTextEdit('Dr rao', 'r rao')).toBe('r rao');
  });

  it('upper-cases text typed in front of the first letter (dstart 0)', () => {
    expect(filterFreeTextEdit('Rao', 'dRao')).toBe('DRao');
    expect(filterFreeTextEdit('rao', 'drao')).toBe('Drao');
  });

  it('replacing the whole text upper-cases the new first letter', () => {
    expect(filterFreeTextEdit('Dr rao', 'm')).toBe('M');
  });

  it('an edit in the middle leaves a lower-case first letter alone', () => {
    expect(filterFreeTextEdit('r rao', 'r raoo')).toBe('r raoo');
    expect(filterFreeTextEdit('r rao', 'r ra')).toBe('r ra');
  });

  it('drops characters outside ASCII letters, digits, punctuation and space from the inserted text only', () => {
    expect(filterFreeTextEdit('Dr', 'Dré')).toBe('Dr');
    expect(filterFreeTextEdit('Dr', 'Dr😀')).toBe('Dr');
    expect(filterFreeTextEdit('', 'éd')).toBe('D');
    expect(filterFreeTextEdit('Dr', 'Dr. K')).toBe('Dr. K');
  });
});

/** Android adapter `setOxytocinDataNew` 1332-1333: an older row's "5 (U/L)" is shown and re-saved as "5". */
describe('strengthForEditing', () => {
  it('strips the unit an older Android build stored, and trims', () => {
    expect(strengthForEditing('5 (U/L)')).toBe('5');
    expect(strengthForEditing('2.5 (U/L)')).toBe('2.5');
    expect(strengthForEditing('5 (U/L) (U/L)')).toBe('5');
  });

  it('keeps any other value as it is (Android only touches text with the unit)', () => {
    expect(strengthForEditing('5')).toBe('5');
    expect(strengthForEditing(' 5 ')).toBe(' 5 ');
    expect(strengthForEditing(undefined)).toBeUndefined();
    expect(strengthForEditing('')).toBe('');
  });
});
