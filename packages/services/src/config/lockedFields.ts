import { isLockedField, STAGE } from '@ezazi/clinical-rules';
import { listFields, type InvariantRule, type OptionConfig, type PublishedConfig } from '@ezazi/schemas';
import type { ConfigIssue } from './issues';

type Push = (rule: InvariantRule, path: string) => void;

function checkLockedOptions(options: readonly OptionConfig[] | undefined, path: string, push: Push): void {
  for (const option of options ?? []) {
    if (!option.isEnabled) push('lockedOptionDisabled', `${path}[${option.value}]`);
  }
}

const MONITORING: ReadonlySet<string> = new Set([STAGE.STAGE1, STAGE.STAGE2]);

/**
 * Every clinical screen. Interim, until the clinical team names the core fields (decision 4): every
 * field on these screens is locked, so config can't hide one (e.g. the maternal-death reason) or
 * disable its options. Stage 1/2 locks come from `@ezazi/clinical-rules` (`isLockedField`).
 */
export const CLINICAL_SCREENS: ReadonlySet<string> = new Set([
  STAGE.STAGE1,
  STAGE.STAGE2,
  'stage1End',
  'stage2End',
  'stage3',
  'stage4',
  'stage4End',
]);

function isLocked(screen: string, key: string): boolean {
  if (!CLINICAL_SCREENS.has(screen)) return false;
  return MONITORING.has(screen) ? isLockedField(key) : true;
}

/**
 * Clinical locks: a section of a clinical screen can't be hidden (that would hide its fields, e.g.
 * the Stage 3 newborn details), a locked field can't be hidden and its options can't be disabled.
 * Any issue returned rejects the document (with the structural rules).
 */
export function checkLockedFields(document: PublishedConfig): ConfigIssue[] {
  const issues: ConfigIssue[] = [];
  const push: Push = (rule, path) => issues.push({ kind: 'invariant', rule, path });
  for (const [screen, content] of Object.entries(document.screens)) {
    if (!CLINICAL_SCREENS.has(screen) || !('sections' in content)) continue;
    for (const section of content.sections) {
      if (!section.isEnabled) push('lockedSectionHidden', `${screen}.${section.key}`);
    }
  }
  for (const { path, field } of listFields(document)) {
    const screen = path.slice(0, path.indexOf('.'));
    if (!isLocked(screen, field.key)) continue;
    if (!field.isEnabled) push('lockedFieldHidden', path);
    checkLockedOptions(field.options, path, push);
    for (const input of field.inputs ?? []) checkLockedOptions(input.options, `${path}.${input.key}`, push);
  }
  return issues;
}
