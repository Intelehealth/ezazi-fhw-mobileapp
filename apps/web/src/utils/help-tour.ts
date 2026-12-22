/**
 * One help-tour step, in the shape the admin's Help Tour JSON uses (IH's
 * `TourStep`): the text, an optional title, and the CSS selector of the
 * element it points at. A step without a target, or whose target is not on
 * the page, is shown in the middle of the screen.
 */
export interface TourStep {
  content: string;
  title?: string;
  target?: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/**
 * The help tour out of the published config: `themeConfig`'s `helpTourConfig`
 * entry, a JSON string as IH publishes it (an array is read too). Anything
 * unreadable is no tour; steps without text are skipped.
 */
export function toHelpTourSteps(config: unknown): TourStep[] {
  const theme =
    isObject(config) && Array.isArray(config.themeConfig)
      ? config.themeConfig
      : [];
  const entry = theme.find(
    item => isObject(item) && item.key === 'helpTourConfig'
  ) as Record<string, unknown> | undefined;

  let steps: unknown = entry?.value;
  if (typeof steps === 'string') {
    try {
      steps = JSON.parse(steps);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(steps)) return [];

  return steps.flatMap(step => {
    if (!isObject(step)) return [];
    const content = optionalText(step.content);
    if (!content) return [];
    const title = optionalText(step.title);
    const target = optionalText(step.target);
    return [{ content, ...(title && { title }), ...(target && { target }) }];
  });
}

/** The step's element, or null when it has none, it is not on the page or the selector is invalid. */
export function findTourTarget(target: string | undefined): Element | null {
  if (!target) return null;
  try {
    return document.querySelector(target);
  } catch {
    return null;
  }
}
