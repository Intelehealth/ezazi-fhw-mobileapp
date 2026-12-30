/** Number parsing as the Android inputs allow it. Null when the text is not a number. */
import { javaTrim } from './javaTrim';

// Java Integer.parseInt: optional sign, ASCII digits only.
export const JAVA_INT = /^[+-]?\d+$/;

// What a decimal input accepts: digits with at most one point.
const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)$/;

export function parseJavaInt(text: string): number | null {
  return JAVA_INT.test(text) ? Number(text) : null;
}

export function parseDecimal(text: string): number | null {
  return DECIMAL.test(text) ? Number(text) : null;
}

const INT_MIN = -(2 ** 31);
const INT_MAX = 2 ** 31 - 1;

/**
 * Java `Integer.parseInt` exactly where it matters for a stored value: optional sign, ASCII digits,
 * no spaces, and null when the number does not fit a Java `int` (Java throws). Not reproduced: Java
 * also reads non-ASCII Unicode digits (`Character.digit`); no writer stores them (README).
 */
export function parseJavaInt32(text: string): number | null {
  const value = parseJavaInt(text);
  return value !== null && value >= INT_MIN && value <= INT_MAX ? value : null;
}

// Java `Double.parseDouble` decimal grammar (`FloatingDecimal.readJavaFormatString`), after its trim:
// sign, `NaN`, `Infinity`, or digits with an optional point and exponent, then an optional f/F/d/D.
const JAVA_DOUBLE = /^[+-]?(NaN|Infinity|((\d+\.?\d*|\.\d+)([eE][+-]?\d+)?[fFdD]?))$/;

/**
 * Java `Double.parseDouble`: trims like `String.trim()`, then reads the forms above. Null where Java
 * throws. Not reproduced: hexadecimal floats (`0x1p3`), which no writer stores (README).
 */
export function parseJavaDouble(text: string): number | null {
  const trimmed = javaTrim(text);
  const match = JAVA_DOUBLE.exec(trimmed);
  if (!match) return null;
  const negative = trimmed.startsWith('-');
  if (match[1] === 'NaN') return Number.NaN;
  if (match[1] === 'Infinity') return negative ? -Infinity : Infinity;
  return Number(trimmed.replace(/[fFdD]$/, ''));
}
