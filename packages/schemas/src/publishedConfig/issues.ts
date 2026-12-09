/** A rule every published document must keep; breaking one rejects the whole document. */
export type InvariantRule =
  | 'mandatoryMustBeEnabled'
  | 'notHideable'
  | 'lockedMandatory'
  | 'lockedFieldHidden'
  | 'lockedSectionHidden'
  | 'lockedOptionDisabled'
  | 'minNotBelowMax'
  | 'minLengthAboveMaxLength'
  | 'oneDefaultLanguage'
  | 'careTeamSlots'
  | 'unknownDateField';

/**
 * Why a document, or a value in it, was not used as sent: the kinds this contract can report on
 * its own. Consumers that also resolve clinical ranges add their own kinds (`@ezazi/services`).
 */
export type SchemaIssue =
  | { readonly kind: 'notAnObject' }
  | { readonly kind: 'unsupportedSchemaVersion'; readonly schemaVersion: unknown }
  | { readonly kind: 'structure'; readonly path: string; readonly message: string }
  | { readonly kind: 'invariant'; readonly rule: InvariantRule; readonly path: string }
  | { readonly kind: 'unknownEntry'; readonly path: string }
  | { readonly kind: 'duplicateEntry'; readonly path: string }
  | { readonly kind: 'invalidPattern'; readonly path: string }
  | { readonly kind: 'notApplied'; readonly path: string; readonly reason: NotAppliedReason }
  /** A `null` where the contract has no null: the fallback value was used instead. */
  | { readonly kind: 'nullReplaced'; readonly path: string }
  /**
   * A `null` where the contract has no null and the app has no value of its own there (an optional
   * key, or an entry of a list the server sends whole): the key was left out. A required key left
   * out still rejects the document.
   */
  | { readonly kind: 'nullDropped'; readonly path: string }
  /** A label key that is not a language code: that one label was dropped. */
  | { readonly kind: 'invalidLabelKey'; readonly path: string }
  /**
   * A value changed to keep the document consistent: a hidden field is never mandatory
   * (`hiddenNotMandatory`); a form-screen field or section that may not be hidden stays shown (`notHideable`);
   * a locked-mandatory field made optional is made mandatory again (`lockedMandatory`).
   */
  | { readonly kind: 'normalised'; readonly path: string; readonly reason: NormalisedReason };

/** Why a value was changed to keep the document consistent. */
export type NormalisedReason = 'hiddenNotMandatory' | 'notHideable' | 'lockedMandatory';

/** Why a value the server sent is received but not used by this app version. */
export type NotAppliedReason = 'noPackageRange' | 'alertInCode' | 'awaitingClinicalSignOff' | 'unitMismatch';

const REJECTING: ReadonlySet<string> = new Set(['notAnObject', 'unsupportedSchemaVersion', 'structure', 'invariant']);

/** True for issue kinds that reject the whole document; the rest are logged and the value replaced or ignored. */
export function isRejectingKind(kind: string): boolean {
  return REJECTING.has(kind);
}
