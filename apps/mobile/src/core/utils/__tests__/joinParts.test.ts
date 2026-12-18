import { joinParts } from '../joinParts';

describe('joinParts', () => {
  it('keeps the non-empty parts, trimmed, in the order given', () => {
    expect(joinParts(['a', null, ' b ', ''], ' · ')).toBe('a · b');
  });

  it('gives an empty string when every part is empty', () => {
    expect(joinParts([null, '', '   '], ' · ')).toBe('');
  });
});
