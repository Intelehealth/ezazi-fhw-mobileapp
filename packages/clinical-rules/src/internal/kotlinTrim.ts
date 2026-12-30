// Kotlin/JVM `Char.isWhitespace()` = `Character.isWhitespace(c) || Character.isSpaceChar(c)`: tab, line feed,
// vertical tab, form feed, carriage return, U+001C-U+001F, and every space / line / paragraph separator
// (no-break spaces included). Unlike Java `String.trim()`, other control characters are kept.
const SEPARATOR = /^[\p{Zs}\u2028\u2029]$/u;

function isKotlinWhitespace(char: string): boolean {
  const code = char.charCodeAt(0);
  return (code >= 0x09 && code <= 0x0d) || (code >= 0x1c && code <= 0x1f) || SEPARATOR.test(char);
}

/** Kotlin `String.trim()` (Android's Kotlin code, e.g. `AlertScoreCalculator`): strips `Char.isWhitespace` from both ends. */
export function kotlinTrim(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && isKotlinWhitespace(text[start])) start += 1;
  while (end > start && isKotlinWhitespace(text[end - 1])) end -= 1;
  return text.slice(start, end);
}
