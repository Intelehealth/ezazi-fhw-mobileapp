import type { FieldConfig, FieldPath } from '@ezazi/schemas';

/** The answers so far, by field path: one value, or the picked values of a multi-select. */
export type ShownAnswers = Readonly<Partial<Record<FieldPath, string | readonly string[] | null | undefined>>>;

/**
 * Whether a form shows a field for the answers so far, from the published config alone: the field is switched on and,
 * when the document nests it under an option, that option is picked and its parent is itself shown. An answer left
 * behind under a hidden parent therefore shows nothing.
 */
export function isFieldShown(fields: Readonly<Record<FieldPath, FieldConfig>>, path: FieldPath, answers: ShownAnswers): boolean {
  const shown = (at: FieldPath, seen: readonly FieldPath[]): boolean => {
    const field = fields[at];
    if (!field?.isEnabled || seen.includes(at)) return false;
    if (!field.shownWhen?.length) return true;
    const place = at.slice(0, at.lastIndexOf('.') + 1);
    return field.shownWhen.some((link) => {
      const parent = `${place}${link.field}` as FieldPath;
      const answer = answers[parent];
      const picked = Array.isArray(answer) ? answer.includes(link.option) : answer === link.option;
      return picked && shown(parent, [...seen, at]);
    });
  };
  return shown(path, []);
}
