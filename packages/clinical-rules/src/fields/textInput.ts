/**
 * Android `FirstLetterUpperCaseInputFilter` (Supervisor Doctor, IV "Other"): keeps only
 * `[a-zA-Z0-9\p{Punct} ]` (ASCII punctuation) and upper-cases the first character.
 */
const ALLOWED = /[a-zA-Z0-9!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~ ]/;

export function filterFreeText(text: string): string {
  const kept = Array.from(text).filter((char) => ALLOWED.test(char)).join('');
  return kept.length > 0 ? kept[0].toUpperCase() + kept.slice(1) : kept;
}

/**
 * Android `FirstLetterUpperCaseInputFilter` as it runs on one edit (added 2026-12-11): only the inserted text is
 * filtered, and its first character is upper-cased only when it goes in at position 0 (`dstart == 0`). So deleting
 * the first letter leaves the next one as typed, and an edit later in the text never changes the first letter.
 * `previous` is the box's text before the edit (already filtered), `next` the text the box reports after it.
 */
export function filterFreeTextEdit(previous: string, next: string): string {
  const shorter = Math.min(previous.length, next.length);
  let start = 0;
  while (start < shorter && previous[start] === next[start]) start += 1;
  let kept = 0;
  while (kept < shorter - start && previous[previous.length - 1 - kept] === next[next.length - 1 - kept]) kept += 1;
  const inserted = Array.from(next.slice(start, next.length - kept))
    .filter((char) => ALLOWED.test(char))
    .join('');
  const source = start === 0 && inserted.length > 0 ? inserted[0].toUpperCase() + inserted.slice(1) : inserted;
  return next.slice(0, start) + source + next.slice(next.length - kept);
}

/** Android `android:digits="1234567890"` (medicine Dose and Duration): only the digits 0-9 are kept. */
export function filterDigits(text: string): string {
  return text.replace(/[^0-9]/g, '');
}
