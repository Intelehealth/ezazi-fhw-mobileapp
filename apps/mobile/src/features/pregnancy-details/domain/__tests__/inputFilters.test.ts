import { keepAlphanumeric, keepDigits, keepOtherRiskCharacters } from '../inputFilters';

describe('keepAlphanumeric', () => {
  it('keeps letters and digits', () => {
    expect(keepAlphanumeric('Ab12')).toBe('Ab12');
  });

  it('drops spaces, punctuation and symbols', () => {
    expect(keepAlphanumeric(' A-1 2/b! ')).toBe('A12b');
  });

  it('drops letters outside A-Z', () => {
    expect(keepAlphanumeric('Aé१')).toBe('A');
  });
});

describe('keepDigits', () => {
  it('keeps digits', () => {
    expect(keepDigits('12')).toBe('12');
  });

  it('drops everything else, signs and decimal points included', () => {
    expect(keepDigits('-1.2 a')).toBe('12');
  });

  it('drops digits from other scripts', () => {
    expect(keepDigits('१2')).toBe('2');
  });
});

describe('keepOtherRiskCharacters', () => {
  it('keeps letters, digits, comma, full stop, space and hyphen', () => {
    expect(keepOtherRiskCharacters('Fever, 38.5 - high')).toBe('Fever, 38.5 - high');
  });

  it('drops every other character', () => {
    expect(keepOtherRiskCharacters('BP!@#(160)/100\n')).toBe('BP160100');
  });
});
