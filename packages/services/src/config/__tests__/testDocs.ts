import { expect } from 'vitest';
import type { PublishedConfig } from '@ezazi/schemas';
import nested from '@ezazi/schemas/examples/publishedConfig.example.json';
import { liftNestedFields } from '../ingest';
import { resolveConfig, type ResolveOptions } from '../resolve';
import type { ConfigIssue } from '../issues';

/** The example with its nested child fields lifted beside their parent: the flat shape these tests look fields up in. */
export const example = liftNestedFields(nested) as typeof nested;

/** Any valid full document works as the fallback in these tests; the app's own one is tested in the app. */
export const OPTIONS: ResolveOptions = { profile: 'default', fallback: example };
export const SIGNED_OFF: ResolveOptions = { ...OPTIONS, applyClinicalOverrides: true };

/** A full server document: the example with a higher version, changed by `change`. */
export function serverDoc(change: (doc: PublishedConfig) => void = () => {}): PublishedConfig {
  const doc = structuredClone(example) as unknown as PublishedConfig;
  doc.configVersion = 5;
  change(doc);
  return doc;
}

type FieldScreen = 'setup' | 'stage1' | 'stage1End' | 'stage2' | 'stage2End' | 'stage4End';

export const field = (doc: PublishedConfig, screen: FieldScreen, key: string) =>
  doc.screens[screen].fields.find((entry) => entry.key === key)!;

export const sectionField = (doc: PublishedConfig, screen: 'stage3' | 'stage4', section: string, key: string) =>
  doc.screens[screen].sections.find((entry) => entry.key === section)!.fields.find((entry) => entry.key === key)!;

export function resolved(sent: unknown, options: ResolveOptions = OPTIONS) {
  const result = resolveConfig(sent, options);
  if (result.kind !== 'resolved') throw new Error(`rejected: ${JSON.stringify(result.issues)}`);
  return result;
}

export function rejectedWith(sent: unknown, options: ResolveOptions = OPTIONS): ConfigIssue[] {
  const result = resolveConfig(sent, options);
  expect(result.kind).toBe('rejected');
  return [...result.issues];
}
