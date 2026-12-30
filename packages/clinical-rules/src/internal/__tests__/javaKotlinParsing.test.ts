import { describe, expect, it } from 'vitest';

import { parseJavaDouble, parseJavaInt32 } from '../javaNumbers';
import { kotlinTrim } from '../kotlinTrim';

const ch = (code: number) => String.fromCharCode(code);

describe('parseJavaInt32 (Java Integer.parseInt)', () => {
  it('reads what Java reads', () => {
    expect(parseJavaInt32('120')).toBe(120);
    expect(parseJavaInt32('+60')).toBe(60);
    expect(parseJavaInt32('-1')).toBe(-1);
    expect(parseJavaInt32('0059')).toBe(59);
    expect(parseJavaInt32('2147483647')).toBe(2147483647);
    expect(parseJavaInt32('-2147483648')).toBe(-2147483648);
  });

  it('is null where Java throws NumberFormatException', () => {
    for (const text of ['', ' 1', '1 ', '12.5', '1e2', '+', '2147483648', '-2147483649', 'abc', '0x10']) {
      expect([text, parseJavaInt32(text)]).toEqual([text, null]);
    }
  });
});

describe('parseJavaDouble (Java Double.parseDouble)', () => {
  it('reads what Java reads', () => {
    const cases: [string, number][] = [
      ['98.6', 98.6], [' 98.6 ', 98.6], ['98.6f', 98.6], ['98.6D', 98.6], ['9.86e1', 98.6], ['.5', 0.5], ['5.', 5],
      ['+95', 95], ['-1', -1], ['Infinity', Infinity], ['-Infinity', -Infinity], [`${ch(9)}99.5${ch(10)}`, 99.5],
    ];
    for (const [text, value] of cases) expect([text, parseJavaDouble(text)]).toEqual([text, value]);
    expect(parseJavaDouble('NaN')).toBeNaN();
    expect(parseJavaDouble('-NaN')).toBeNaN();
  });

  it('is null where Java throws', () => {
    for (const text of ['', ' ', '98,6', 'abc', '1e', 'e5', '.', 'NaNf', 'inf', `${ch(0xa0)}98`]) {
      expect([text, parseJavaDouble(text)]).toEqual([text, null]);
    }
  });
});

describe('kotlinTrim (Kotlin String.trim, Char.isWhitespace)', () => {
  it('strips ASCII whitespace, U+001C-U+001F and Unicode space separators, no-break spaces included', () => {
    expect(kotlinTrim(' R ')).toBe('R');
    expect(kotlinTrim(`${ch(9)}${ch(11)}${ch(12)}R${ch(13)}${ch(10)}`)).toBe('R');
    expect(kotlinTrim(`${ch(0x1c)}R${ch(0x1f)}`)).toBe('R');
    expect(kotlinTrim(`${ch(0xa0)}R${ch(0x3000)}`)).toBe('R');
    expect(kotlinTrim(`${ch(0x2028)}R${ch(0x2029)}`)).toBe('R');
  });

  it('keeps other control characters, unlike Java trim', () => {
    expect(kotlinTrim(`${ch(1)}R`)).toBe(`${ch(1)}R`);
    expect(kotlinTrim(`R${ch(0)}`)).toBe(`R${ch(0)}`);
    expect(kotlinTrim(`${ch(0xfeff)}R`)).toBe(`${ch(0xfeff)}R`);
  });
});
