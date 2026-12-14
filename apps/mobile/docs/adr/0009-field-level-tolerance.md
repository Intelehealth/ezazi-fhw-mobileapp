# ADR-0009: A bad field in a server config is skipped on its own; only a document-level fault rejects the document

- **Status:** Proposed (Eng Lead sign-off pending; it changes ADR-0001 / 0007 / 0008 wording, not the contract)
- **Date:** 2026-12-09
- **Decided by:** Mobile module owner
- **Supersedes:** the "reject the whole document" rule of ADR-0001 (read path), the rule wording in ADR-0007 (`lockedMandatory`, `minNotBelowMax`) and ADR-0008 items 3 to 5 and 8, and IMPLEMENTATION_PLAN §6.2. Those ADRs are not edited in meaning; each carries a pointer to this one.

## Context
- Until now any shape fault or broken rule anywhere in a server document rejected the whole document and the phone kept its
  last good config. One mistaken field in the admin panel (a birth weight min equal to its max, a locked field hidden, a
  wrong type in one option) therefore cost every other change in that version.
- Product decision (2026-12-09): "if any issue with any field, skip that field only, not the entire config". The app
  already did this for some faults (`nullReplaced`, `invalidLabelKey`, `invalidPattern`, `unknownEntry`, `normalised`).
- The contract in `@ezazi/schemas` (strict zod schema, `checkDocumentRules`) is also the authoring contract for the web
  admin panel and the backend. Web imports neither `@ezazi/schemas` nor `@ezazi/services` today.

## Decision
1. **Document-level faults still reject the whole document** and keep the cache: not an object, unsupported
   `schemaVersion`, `configVersion` not a whole number of 1 or more, a bad `profile` block, a fault the app's own fallback
   has, and anything not recoverable below. Transport faults (oversize, not JSON, wrong envelope, profile or server
   mismatch of the cache) are unchanged.
2. **Every other fault drops only the unit it sits in** and is logged once as `{ kind: 'dropped', path, reason }`
   (`ConfigIssue` in `@ezazi/services`; `reason` is `structure` or the rule broken). The unit goes back to the app's own
   value (found by key through keyed lists) or is left out when the app has none. The rest of the document is applied
   and, as before, saved. The cache is never deleted for it.
3. **The unit is the smallest one that makes sense** (`unitOf`, `tolerate.ts`):
   - a shape fault: the field (with its options, inputs and limits), a section property, a care-team slot, a feature or
     settings block (`features.chat`, `auth.passwordPolicy`), one entry of a list the server sends whole (language,
     medicine, logo); a whole list that is invalid as a whole (over its cap, none left) goes back to the app's list;
   - a broken rule puts back just what it names: `minNotBelowMax` both bounds, `minLengthAboveMaxLength` both lengths,
     `unknownDateField` the date and time limits, a hidden locked field or section its flags, a disabled locked option that
     option, `oneDefaultLanguage` the language list, `careTeamSlots` the care team. The field's other rules stay.
4. **`@ezazi/schemas` is unchanged.** The strict schema, `checkDocumentRules` and the JSON Schema stay the authoring
   contract: the admin panel and backend can still refuse such a document before publishing. The tolerance lives in
   `@ezazi/services` (`resolveConfig`: `tolerate.ts`, `jsonPath.ts`), so the phones accept what the backend would refuse and
   web needs no change. The exported JSON Schema is byte-identical.
5. **Birth weight** (ADR-0008 item 8): a min equal to or above the max drops only the birth weight range (both bounds):
   no limit applies, the rest of the document is used.

## Consequences
- **Web admin / backend:** unchanged contract. Phones now skip a bad field instead of rejecting the document, so the
  admin panel can't take every phone back to the previous config with one mistake, and the opposite: a mistake is easier
  to miss. The backend should keep running `checkDocumentRules` and the locks before publishing; `dropped` lines in the
  phone logs show what was skipped.
- **A skipped field means the app's own value**, which can differ from what the admin intended; that is the safe side
  (Android's behaviour). It is logged, grouped, with the field path.
- **A new rule** in `checkDocumentRules` or `checkLockedFields` needs a repair in `repairRule`; a rule with no repair
  still rejects the document (safe default), and a test lists every rule.
- **Cost:** one extra validation round per fault group (at most 6 rounds); a clean document costs nothing extra.
- **Open:** whether a skipped unit should also be reported to the server (telemetry owner).

## Evidence
- `packages/services/src/config/__tests__/fieldTolerance.test.ts` and the rewritten rejection tests (`resolve`,
  `clinicalLocks`, `stage3Locks`, `serverMistakes`, `birthWeight`); mobile `configStore.test.ts` (server and cached
  documents with one bad field are applied and saved; document-level faults still keep the cache).
