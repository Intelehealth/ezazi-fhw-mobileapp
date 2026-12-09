import { initialsOf } from '../initials';

describe('initialsOf', () => {
  it('takes the first letter of the first and last name', () => {
    expect(initialsOf('Priya Jadhav')).toBe('PJ');
  });

  it('skips the middle name', () => {
    expect(initialsOf('Shravani Manish Lande')).toBe('SL');
  });

  it('gives one letter for a single-word name', () => {
    expect(initialsOf('Priya')).toBe('P');
  });

  it('gives an empty string for an empty name', () => {
    expect(initialsOf('')).toBe('');
  });

  it('gives an empty string for spaces only', () => {
    expect(initialsOf('   ')).toBe('');
  });

  it('keeps a whole Devanagari character', () => {
    expect(initialsOf('प्रिया जाधव')).toBe('पज');
  });
});
