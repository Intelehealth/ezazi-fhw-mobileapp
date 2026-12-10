import type { MonitoringStage, RangeProfileId, ResolvedAlertTable, ResolvedRangeTable, ResolvedRiskScore } from '@ezazi/clinical-rules';
import {
  checkDocumentRules,
  listFields,
  publishedConfigSchema,
  SUPPORTED_SCHEMA_VERSIONS,
  type FieldConfig,
  type FieldPath,
  type FieldValidation,
  type PublishedConfig,
} from '@ezazi/schemas';
import { isRejecting, type ConfigIssue } from './issues';
import { checkLockedFields } from './lockedFields';
import { entryId, isKeyedList, mergeDocuments } from './merge';
import { dropInvalidLabelKeys, normaliseDocument } from './normalise';
import { MONITORING_STAGES, hasPackageAlert, hasPackageRange, resolveClinicalTables } from './ranges';

/** A document the app can run on: merged over the app's fallback, validated, frozen, with lookups built once. */
export interface ResolvedConfig {
  readonly configVersion: number;
  readonly origin: 'bundled' | 'server';
  readonly document: PublishedConfig;
  readonly fields: Readonly<Record<FieldPath, FieldConfig>>;
  /** Validation ranges per monitoring stage: server config, then client profile, then Android base. */
  readonly ranges: Readonly<Record<MonitoringStage, ResolvedRangeTable>>;
  /** Alert thresholds per monitoring stage, by the same three layers. */
  readonly alerts: Readonly<Record<MonitoringStage, ResolvedAlertTable>>;
  /** Risk score numbers, by the same three layers. */
  readonly riskScore: ResolvedRiskScore;
}

export type ResolveResult =
  | { readonly kind: 'resolved'; readonly config: ResolvedConfig; readonly issues: readonly ConfigIssue[] }
  | { readonly kind: 'rejected'; readonly issues: readonly ConfigIssue[] };

export interface ResolveOptions {
  /** The build's range profile; server min/max apply on top of it. */
  readonly profile: RangeProfileId;
  /** The app's built-in document (its behaviour with no server config): every missing key comes from it. */
  readonly fallback: unknown;
  /**
   * Apply the server's clinical numbers (ranges, alert thresholds, risk score) through the clinical
   * guardrails. Off until the clinical team signs the limits off: until then they are reported
   * `notApplied` and the client profile / Android base are used.
   */
  readonly applyClinicalOverrides?: boolean;
  /**
   * The fallback is already in validated form (`publishedConfigSchema.parse(fallback)` equals it,
   * which the app's tests prove), so it is not validated again on the device. Saves the zod pass over
   * the whole fallback at every start. Server and cached documents are always validated.
   */
  readonly fallbackIsParsed?: boolean;
}

/** Longest server `pattern` compiled on the device; longer ones are dropped (they slow every keystroke). */
export const MAX_PATTERN_LENGTH = 200;

/** How many rounds of `null` replacement are tried before the document is rejected. */
const NULL_REPLACEMENT_ROUNDS = 5;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A deep copy of plain JSON: the documents are JSON, and this works the same in Hermes and Node. */
function copyJson<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

/** Sent-envelope checks done before anything is merged; an issue here rejects the document. */
function checkEnvelope(sent: unknown): ConfigIssue | null {
  if (!isPlainObject(sent)) return { kind: 'notAnObject' };
  const supported: readonly number[] = SUPPORTED_SCHEMA_VERSIONS;
  if (typeof sent.schemaVersion !== 'number' || !supported.includes(sent.schemaVersion)) {
    return { kind: 'unsupportedSchemaVersion', schemaVersion: sent.schemaVersion };
  }
  const { configVersion } = sent;
  if (typeof configVersion !== 'number' || !Number.isSafeInteger(configVersion) || configVersion < 1) {
    return { kind: 'structure', path: 'configVersion', message: 'configVersion must be a whole number of 1 or more' };
  }
  return null;
}

/** A pattern that is too long or doesn't compile is dropped and logged; the field's other rules stay. */
function dropBadPattern(validation: FieldValidation | undefined, path: string, issues: ConfigIssue[]): void {
  if (!validation?.pattern) return;
  try {
    if (validation.pattern.length > MAX_PATTERN_LENGTH) throw new Error('too long');
    new RegExp(validation.pattern, 'u');
  } catch {
    issues.push({ kind: 'invalidPattern', path });
    validation.pattern = null;
  }
}

function dropBadPatterns(document: PublishedConfig, issues: ConfigIssue[]): void {
  for (const { path, field } of listFields(document)) {
    dropBadPattern(field.validation, path, issues);
    for (const input of field.inputs ?? []) dropBadPattern(input.validation, `${path}.${input.key}`, issues);
  }
}

const MONITORING: ReadonlySet<string> = new Set(MONITORING_STAGES);

/**
 * Values the server changed that this app version does not use: alert bands and min/max with no
 * clinical-rules owner. Stage 1/2 numbers clinical-rules owns go through `resolveClinicalTables`.
 */
function findNotApplied(document: PublishedConfig, fallback: PublishedConfig, issues: ConfigIssue[]): void {
  const before = new Map(listFields(fallback).map(({ path, field }) => [path, field]));
  for (const { path, field } of listFields(document)) {
    const original = before.get(path);
    if (!original) continue;
    const monitored = MONITORING.has(path.slice(0, path.indexOf('.')));
    if (!(monitored && hasPackageAlert(field.key)) && JSON.stringify(field.alert) !== JSON.stringify(original.alert)) {
      issues.push({ kind: 'notApplied', path, reason: 'alertInCode' });
    }
    const pairs = [{ key: field.key, now: field.validation, was: original.validation, at: path }].concat(
      (field.inputs ?? []).map((input) => ({
        key: input.key,
        now: input.validation,
        was: original.inputs?.find((entry) => entry.key === input.key)?.validation,
        at: `${path}.${input.key}`,
      })),
    );
    for (const { key, now, was, at } of pairs) {
      if (monitored && hasPackageRange(key)) continue;
      if (now?.min !== was?.min || now?.max !== was?.max) issues.push({ kind: 'notApplied', path: at, reason: 'noPackageRange' });
    }
  }
}

function valueAt(root: unknown, path: readonly PropertyKey[]): unknown {
  let node = root;
  for (const key of path) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<PropertyKey, unknown>)[key];
  }
  return node;
}

function setAt(root: unknown, path: readonly PropertyKey[], value: unknown): void {
  const parent = valueAt(root, path.slice(0, -1));
  if (parent !== null && typeof parent === 'object') (parent as Record<PropertyKey, unknown>)[path[path.length - 1]] = value;
}

/**
 * The fallback's value for a place in the merged document. Through a keyed list (fields, sections,
 * inputs, options, rules) the fallback entry is found by its key, never by position. A list the
 * server sends whole (languages, medicines, logos) has no matching fallback entry: undefined.
 */
function fallbackValueAt(merged: unknown, fallback: unknown, path: readonly PropertyKey[]): unknown {
  let node = merged;
  let original = fallback;
  for (const step of path) {
    if (typeof step === 'number') {
      if (!Array.isArray(node) || !Array.isArray(original) || !isKeyedList(original)) return undefined;
      const id = entryId(node[step]);
      if (id === undefined) return undefined;
      node = node[step];
      original = original.find((entry) => entryId(entry) === id);
    } else {
      if (!isPlainObject(node) || !isPlainObject(original)) return undefined;
      node = node[step as string];
      original = original[step as string];
    }
    if (original === undefined) return undefined;
  }
  return original;
}

/**
 * A `null` the schema doesn't allow: replaced by the fallback's value at the same place
 * (`nullReplaced`), or, when the fallback has none there, the key is left out (`nullDropped`).
 * Returns false when nothing could be done (a `null` list entry), which rejects the document.
 */
function handleNull(merged: unknown, fallback: unknown, path: readonly PropertyKey[], issues: ConfigIssue[]): boolean {
  const at = path.map(String).join('.');
  const replacement = fallbackValueAt(merged, fallback, path);
  if (replacement !== undefined) {
    setAt(merged, path, copyJson(replacement));
    issues.push({ kind: 'nullReplaced', path: at });
    return true;
  }
  const parent = valueAt(merged, path.slice(0, -1));
  const key = path[path.length - 1];
  if (typeof key !== 'string' || !isPlainObject(parent)) return false;
  delete parent[key];
  issues.push({ kind: 'nullDropped', path: at });
  return true;
}

/**
 * Validates the merged document. A `null` the schema doesn't allow is replaced or left out (see
 * `handleNull`) and validation runs again; any other mismatch rejects. A required key left out
 * still rejects on the next round.
 */
function parse(merged: unknown, fallback: unknown, issues: ConfigIssue[]): PublishedConfig | null {
  for (let round = 0; round <= NULL_REPLACEMENT_ROUNDS; round += 1) {
    const result = publishedConfigSchema.safeParse(merged);
    if (result.success) return result.data;
    let changed = false;
    if (round < NULL_REPLACEMENT_ROUNDS) {
      for (const issue of result.error.issues) {
        if (valueAt(merged, issue.path) === null && handleNull(merged, fallback, issue.path, issues)) changed = true;
      }
    }
    if (!changed) {
      for (const issue of result.error.issues) {
        issues.push({ kind: 'structure', path: issue.path.map(String).join('.'), message: issue.message });
      }
      return null;
    }
  }
  return null;
}

/** The fallback parsed once per fallback object: it is read-only after that, so it is safe to share. */
const parsedFallbacks = new WeakMap<object, PublishedConfig | null>();

function parsedFallback(fallback: unknown, alreadyParsed: boolean): PublishedConfig | null {
  if (!isPlainObject(fallback)) return null;
  if (!parsedFallbacks.has(fallback)) {
    if (alreadyParsed) {
      parsedFallbacks.set(fallback, deepFreeze(copyJson(fallback) as PublishedConfig));
    } else {
      const parsed = publishedConfigSchema.safeParse(fallback);
      parsedFallbacks.set(fallback, parsed.success ? deepFreeze(parsed.data) : null);
    }
  }
  return parsedFallbacks.get(fallback) ?? null;
}

/**
 * Turns a server document (or `null` for the fallback alone) into the config the app runs on.
 * Rejected when the envelope, the shape or a rule is wrong; the caller then keeps the config it
 * already has. Pure: same input, same output.
 */
export function resolveConfig(sent: unknown, options: ResolveOptions): ResolveResult {
  const issues: ConfigIssue[] = [];
  const { fallback } = options;

  if (sent !== null) {
    const envelopeIssue = checkEnvelope(sent);
    if (envelopeIssue) return { kind: 'rejected', issues: [envelopeIssue] };
  }

  const merged = copyJson(sent === null ? fallback : mergeDocuments(fallback, sent, '', issues));
  dropInvalidLabelKeys(merged, '', issues);
  // The fallback alone, already in validated form: no zod pass (see `fallbackIsParsed`).
  const trusted = sent === null && options.fallbackIsParsed === true && isPlainObject(merged);
  const document = trusted ? (merged as PublishedConfig) : parse(merged, fallback, issues);
  if (!document) return { kind: 'rejected', issues };

  dropBadPatterns(document, issues);
  normaliseDocument(document, issues);
  issues.push(...checkDocumentRules(document), ...checkLockedFields(document));
  if (issues.some(isRejecting)) return { kind: 'rejected', issues };

  if (sent !== null) {
    const original = parsedFallback(fallback, options.fallbackIsParsed === true);
    if (original) findNotApplied(document, original, issues);
  }
  const clinical = resolveClinicalTables(document, options.profile, options.applyClinicalOverrides ?? false, issues);
  const fields = Object.fromEntries(listFields(document).map(({ path, field }) => [path, field])) as Record<
    FieldPath,
    FieldConfig
  >;

  const config: ResolvedConfig = {
    configVersion: document.configVersion,
    origin: sent === null ? 'bundled' : 'server',
    document,
    fields,
    ranges: clinical.ranges,
    alerts: clinical.alerts,
    riskScore: clinical.riskScore,
  };
  return { kind: 'resolved', config: deepFreeze(config), issues: deepFreeze(issues) };
}

/** The app's fallback document alone. Throws if it is invalid, which the app's tests rule out. */
export function resolveFallbackConfig(
  fallback: unknown,
  profile: RangeProfileId,
  options: Pick<ResolveOptions, 'fallbackIsParsed'> = {},
): ResolvedConfig {
  const result = resolveConfig(null, { profile, fallback, ...options });
  if (result.kind === 'rejected') {
    throw new Error(`Fallback config is invalid: ${JSON.stringify(result.issues.slice(0, 3))}`);
  }
  return result.config;
}
