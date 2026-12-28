import { useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { FIELD_RULE_MESSAGE, textRule, type FieldPath, type FormScreenName, type OptionConfig } from '@ezazi/schemas';
import { isFieldShown, type ResolvedConfig, type ShownAnswers } from '@ezazi/services';
import { toFieldView, type FieldView } from './fieldView';
import { PinnedConfigContext } from './PinnedConfig';
import { usePublishedConfigStore } from './runtime/configStore';

/**
 * Screens wired with `useScreenConfig` (`FORM_SCREENS` in `@ezazi/schemas`). The labour screens
 * (stage1…stage4 and their End dialogs) are not here: their config is applied once, in the card builder.
 */
export type FormScreen = FormScreenName;

/** A field of one screen, without the screen: `location`, `personal.firstName`. */
export type ScreenField<S extends FormScreen> = FieldPath extends infer P
  ? P extends `${S}.${infer Rest}`
    ? Rest
    : never
  : never;

/** What a control needs from config. Pass each one you use by name; don't spread it onto a control. */
export interface ConfiguredProps {
  /** Server label for the language, else the screen's own translation. */
  readonly label: string;
  /** Show the * mark. `schema()` blocks Save on a blank field exactly when this is true. */
  readonly required: boolean;
  /** False only when editing a saved record and the server locked this field. */
  readonly editable: boolean;
  /** Options that are switched on, in code order. A saved value that is now off still shows. */
  readonly options: readonly OptionConfig[];
}

export interface ScreenConfig<S extends FormScreen> {
  /**
   * Draw this field? Pass the form's values for a field the config nests under an option (`Other`, `Known`): it is
   * drawn only while that option is picked. Values are keyed by the config field's key, or as `schema`'s `names` maps them.
   */
  show(field: ScreenField<S>, values?: Readonly<Record<string, unknown>>, names?: Partial<Record<string, ScreenField<S>>>): boolean;
  /** Label, required mark, editable and options for this field. */
  props(field: ScreenField<S>, labelKey: string): ConfiguredProps;
  /**
   * Your zod object with config applied. Config decides whether a field is checked at all (hidden: no)
   * and whether it may be left blank (`isMandatory`); your own rules still check anything typed, with
   * your messages, and the server's length, input type and pattern rules are added when it sends them.
   * Form names match the config field's key (`firstName` ↔ `personal.firstName`); pass `names` only
   * for a form name that differs. Write your schema with checks (`superRefine`), not transforms: when
   * only a hidden or blank optional field failed it, the values pass as entered. A field nested under an option is
   * checked only while that option is picked; its parent must be in the same form, or it is always checked.
   */
  schema<T extends z.ZodObject>(
    base: T,
    names?: Partial<Record<keyof z.infer<T> & string, ScreenField<S>>>,
  ): z.ZodType<z.output<T>, z.input<T>>;
  /** The raw view, for anything the three helpers above don't cover. */
  field(field: ScreenField<S>): FieldView;
}

interface Options {
  /** 'edit' when the screen edits a saved record: a server-locked field becomes read-only. */
  readonly mode?: 'new' | 'edit';
}

const keyOf = (field: string) => field.slice(field.lastIndexOf('.') + 1);

const isBlank = (value: unknown) =>
  value === undefined || value === null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && value.length === 0);

/**
 * Everything a form screen needs from the published config. The config is pinned when the screen
 * opens, so a new version arriving mid-form never changes it.
 *
 *   const cfg = useScreenConfig('setup');
 *   useForm({ resolver: zodResolver(cfg.schema(baseSchema)) });
 *   {cfg.show('location') && <Field label={cfg.props('location', 'setup.location').label} … />}
 */
export function useScreenConfig<S extends FormScreen>(screen: S, { mode = 'new' }: Options = {}): ScreenConfig<S> {
  const pinned = useContext(PinnedConfigContext);
  // Read once, without subscribing: the screen keeps the config it opened with.
  const [config] = useState<ResolvedConfig>(() => pinned ?? usePublishedConfigStore.getState().config);
  const { t, i18n } = useTranslation();
  const language = i18n.language;

  return useMemo(() => {
    const views = new Map<string, FieldView>();
    const view = (field: string): FieldView => {
      let found = views.get(field);
      if (!found) {
        found = toFieldView(config, `${screen}.${field}` as FieldPath, language);
        views.set(field, found);
      }
      return found;
    };
    const screenFields = Object.keys(config.fields)
      .filter((path) => path.startsWith(`${screen}.`))
      .map((path) => path.slice(screen.length + 1));

    const fieldOfName = (name: string, names: Partial<Record<string, string>>) =>
      names[name] ?? screenFields.find((f) => keyOf(f) === name);
    // Is a nested field revealed by the form's values? A parent that is not in the form can't hide it.
    const revealed = (field: string, values: Readonly<Record<string, unknown>>, names: Partial<Record<string, string>>): boolean => {
      const answers: Record<string, unknown> = {};
      for (const name of Object.keys(values)) {
        const at = fieldOfName(name, names);
        if (at) answers[`${screen}.${at}`] = values[name];
      }
      const place = `${screen}.${field}`.slice(0, `${screen}.${field}`.lastIndexOf('.') + 1);
      const links = view(field).shownWhen;
      if (links.length > 0 && !links.some((link) => `${place}${link.field}` in answers)) return true;
      return isFieldShown(config.fields, `${screen}.${field}` as FieldPath, answers as ShownAnswers);
    };

    return {
      show: (field, values, names = {}) => view(field).visible && (values === undefined || revealed(field, values, names)),
      field: (field) => view(field),
      props: (field, labelKey) => {
        const v = view(field);
        return {
          label: v.labelOverride ?? t(labelKey),
          required: v.required,
          editable: mode === 'new' || v.editable,
          options: v.options,
        };
      },
      schema: (base, names = {}) => {
        const byFormName = new Map<string, FieldView>();
        for (const name of Object.keys(base.shape)) {
          const field = fieldOfName(name, names);
          if (field) byFormName.set(name, view(field));
        }
        // Config decides shown and required. The screen's own error on a field is dropped only when the
        // field is hidden (nothing the user can fix) or optional and left blank (config said optional).
        // A field the user can't change (hidden, not revealed by its parent's answer, or locked while editing a saved
        // record) is never checked.
        const untouchable = (v: FieldView, values: Record<string, unknown>) => {
          if (!v.visible || (mode === 'edit' && !v.editable)) return true;
          if (v.shownWhen.length === 0) return false;
          const form = Object.fromEntries(Object.keys(base.shape).map((name) => [name, values[name]]));
          return !revealed(v.path.slice(screen.length + 1), form, names);
        };
        // A type error is never dropped: zod skips an object-level superRefine after one, so dropping it
        // would pass every field that refine checks.
        const ignored = (issue: z.core.$ZodIssue, values: Record<string, unknown>) => {
          const name = issue.path[0];
          const v = typeof name === 'string' ? byFormName.get(name) : undefined;
          return (
            issue.code !== 'invalid_type' &&
            v !== undefined &&
            (untouchable(v, values) || (!v.required && isBlank(values[name as string])))
          );
        };
        return z.any().transform((input: unknown, ctx) => {
          const values = (input ?? {}) as Record<string, unknown>;
          const parsed = base.safeParse(input);
          const kept = parsed.success ? [] : parsed.error.issues.filter((issue) => !ignored(issue, values));
          for (const issue of kept) ctx.addIssue({ code: 'custom', message: issue.message, path: issue.path });
          for (const [name, v] of byFormName) {
            // One message per field: the screen's own message wins.
            if (untouchable(v, values) || kept.some((issue) => issue.path[0] === name)) continue;
            const value = values[name];
            if (value !== undefined && value !== null && typeof value !== 'string') {
              // A list, date or number: config can only require it (text rules are for text).
              if (v.required && isBlank(value)) ctx.addIssue({ code: 'custom', message: t(FIELD_RULE_MESSAGE.required), path: [name] });
              continue;
            }
            const result = textRule(v, t).safeParse(value ?? '');
            if (!result.success) {
              for (const issue of result.error.issues) ctx.addIssue({ code: 'custom', message: issue.message, path: [name] });
            }
          }
          // Only ignored errors failed the screen's schema: the values pass as entered.
          return parsed.success ? parsed.data : input;
        }) as unknown as z.ZodType<z.output<typeof base>, z.input<typeof base>>;
      },
    } satisfies ScreenConfig<S>;
  }, [config, screen, language, mode, t]);
}
