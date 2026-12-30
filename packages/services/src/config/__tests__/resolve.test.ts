import { describe, it, expect } from 'vitest';
import { publishedConfigSchema, type PublishedConfig } from '@ezazi/schemas';
import { example } from './testDocs';
import { MAX_PATTERN_LENGTH, resolveConfig, resolveFallbackConfig } from '../resolve';
import type { ConfigIssue } from '../issues';

/** Any valid full document works as the fallback here; the app's own one is tested in the app. */
const fallback = example;
const OPTIONS = { profile: 'default', fallback } as const;
const resolveFallback = () => resolveFallbackConfig(fallback, 'default');

/** A full server document: the fallback with a higher version, changed by `change`. */
function serverDoc(change: (doc: PublishedConfig) => void = () => {}): PublishedConfig {
  const doc = structuredClone(fallback) as unknown as PublishedConfig;
  doc.configVersion = 5;
  change(doc);
  return doc;
}

const field = (doc: PublishedConfig, screen: 'stage1' | 'stage2' | 'setup', key: string) =>
  doc.screens[screen].fields.find((entry) => entry.key === key)!;
const visitField = (doc: PublishedConfig, key: string) =>
  doc.screens.visitDetails.sections.flatMap((section) => section.fields).find((entry) => entry.key === key)!;

function resolved(sent: unknown) {
  const result = resolveConfig(sent, OPTIONS);
  if (result.kind !== 'resolved') throw new Error(`rejected: ${JSON.stringify(result.issues)}`);
  return result;
}

function rejectedWith(sent: unknown): ConfigIssue[] {
  const result = resolveConfig(sent, OPTIONS);
  expect(result.kind).toBe('rejected');
  return [...result.issues];
}

describe('the fallback alone', () => {
  it('resolves with no issues, as the bundled origin', () => {
    const result = resolved(null);
    expect(result.issues).toEqual([]);
    expect(result.config.origin).toBe('bundled');
  });

  it('is frozen, and resolving twice gives equal results', () => {
    const first = resolveFallback();
    expect(Object.isFrozen(first.document.screens.stage1.fields[0])).toBe(true);
    expect(resolveFallback()).toEqual(first);
  });

  it('throws when the fallback itself is invalid', () => {
    expect(() => resolveFallbackConfig({ schemaVersion: 1 }, 'default')).toThrow('Fallback config is invalid');
  });
});

describe('merging a server document', () => {
  it('fills every missing key from the bundled default', () => {
    const result = resolved({ schemaVersion: 1, configVersion: 3, features: { stage4: { isEnabled: false } } });
    expect(result.config.configVersion).toBe(3);
    expect(result.config.origin).toBe('server');
    expect(result.config.document.features.stage4.isEnabled).toBe(false);
    expect(result.config.document.screens).toEqual(resolveFallback().document.screens);
  });

  it('rejects a document without a usable configVersion (missing, 0, negative, fractional, text)', () => {
    for (const configVersion of [undefined, 0, -1, 1.5, '2']) {
      expect(rejectedWith({ schemaVersion: 1, configVersion })).toEqual([
        { kind: 'structure', path: 'configVersion', message: 'configVersion must be a whole number of 1 or more' },
      ]);
    }
  });

  it('merges a field by key and keeps a server label for that language', () => {
    const result = resolved({
      schemaVersion: 1,
      configVersion: 2,
      screens: { setup: { fields: [{ key: 'location', label: { hi: 'स्थान' } }] } },
    });
    expect(result.config.fields['setup.location']).toMatchObject({ isEnabled: true, label: { hi: 'स्थान' } });
  });

  it('drops a field or option the app has no code for, and says so', () => {
    const result = resolved(
      serverDoc((doc) => {
        doc.screens.setup.fields.push({ key: 'shoeSize', isEnabled: true, isMandatory: false, isEditable: true });
        field(doc, 'stage1', 'companion').options!.push({ value: 'Grandmother', isEnabled: true });
      }),
    );
    expect(result.issues).toEqual([
      { kind: 'unknownEntry', path: 'screens.setup.fields[shoeSize]' },
      { kind: 'unknownEntry', path: 'screens.stage1.fields[companion].options[Grandmother]' },
    ]);
    expect(result.config.fields['stage1.companion'].options!.map((option) => option.value)).not.toContain('Grandmother');
  });

  it('keeps the first of two entries with the same key', () => {
    const result = resolved(
      serverDoc((doc) => {
        doc.screens.setup.fields.push({ ...doc.screens.setup.fields[0], isMandatory: true });
      }),
    );
    expect(result.issues).toEqual([{ kind: 'duplicateEntry', path: 'screens.setup.fields[location]' }]);
  });

  it('replaces a list without keys whole (languages)', () => {
    const result = resolved(
      serverDoc((doc) => {
        doc.locale.languages = [{ code: 'ne', name: 'नेपाली', enName: 'Nepali', isDefault: true }];
      }),
    );
    expect(result.config.document.locale.languages.map((language) => language.code)).toEqual(['ne']);
  });
});

describe('rejecting a document', () => {
  it('rejects something that is not an object', () => {
    expect(rejectedWith('<html>')).toEqual([{ kind: 'notAnObject' }]);
    expect(rejectedWith([])).toEqual([{ kind: 'notAnObject' }]);
  });

  it('rejects a schema version this app cannot read', () => {
    expect(rejectedWith({ schemaVersion: 2 })).toEqual([{ kind: 'unsupportedSchemaVersion', schemaVersion: 2 }]);
    expect(rejectedWith({ configVersion: 9 })).toEqual([{ kind: 'unsupportedSchemaVersion', schemaVersion: undefined }]);
  });

  it('a wrong type puts back only that block, logged, and the rest of the document is used (ADR-0010)', () => {
    const result = resolved({
      schemaVersion: 1,
      configVersion: 2,
      features: { stage4: { isEnabled: 'yes' }, chat: { isEnabled: false } },
    });
    expect(result.issues).toEqual([{ kind: 'dropped', path: 'features.stage4', reason: 'structure' }]);
    expect(result.config.document.features.stage4.isEnabled).toBe(example.features.stage4.isEnabled);
    expect(result.config.document.features.chat.isEnabled).toBe(false);
  });

  it('a wrong type in one field puts back that field only', () => {
    const result = resolved(
      serverDoc((doc) => {
        (field(doc, 'stage1', 'pulse') as unknown as { isMandatory: string }).isMandatory = 'sometimes';
        field(doc, 'stage1', 'posture').label = { en: 'Position' };
      }),
    );
    expect(result.issues).toEqual([expect.objectContaining({ kind: 'dropped', reason: 'structure' })]);
    expect(result.issues[0]).toMatchObject({ path: expect.stringMatching(/^screens\.stage1\.fields\.\d+$/) });
    expect(result.config.fields['stage1.pulse']).toEqual(resolveFallback().fields['stage1.pulse']);
    expect(result.config.fields['stage1.posture'].label).toEqual({ en: 'Position' });
  });

  it('a wrong type in a list the server sends whole drops that entry; a whole bad list goes back to the app list', () => {
    const bad = { ...example.masterData.medicines[0], name: 'Odd', isEnabled: 'maybe' };
    const result = resolved(serverDoc((doc) => (doc.masterData.medicines = [...doc.masterData.medicines, bad as never])));
    expect(result.issues).toEqual([{ kind: 'dropped', path: `masterData.medicines.${example.masterData.medicines.length}`, reason: 'structure' }]);
    expect(result.config.document.masterData.medicines).toHaveLength(example.masterData.medicines.length);
    const notAList = resolved({ schemaVersion: 1, configVersion: 2, masterData: { medicines: 'none' } });
    expect(notAList.issues).toEqual([{ kind: 'dropped', path: 'masterData.medicines', reason: 'structure' }]);
    expect(notAList.config.document.masterData.medicines).toEqual(example.masterData.medicines);
  });

  it('several faults at once: each unit is put back, everything else is applied', () => {
    const result = resolved(
      serverDoc((doc) => {
        field(doc, 'stage1', 'pulse').validation = { min: 200, max: 100 };
        doc.screens.visitDetails.careTeam.maxSlots = 1;
        field(doc, 'stage2', 'posture').isEnabled = false;
        (doc.features.chat as unknown as { isEnabled: string }).isEnabled = 'x';
        doc.features.stage4.isEnabled = false;
      }),
    );
    expect(result.issues.filter((issue) => issue.kind === 'dropped').map((issue) => (issue as { reason: string }).reason).sort()).toEqual(
      ['careTeamSlots', 'lockedFieldHidden', 'minNotBelowMax', 'structure'].sort(),
    );
    expect(result.config.document.features.stage4.isEnabled).toBe(false);
  });

  it('rejects today\'s FHW-shaped response', () => {
    expect(rejectedWith({ specialization: [], language: [], patient_registration: {}, version: 4 })[0]?.kind).toBe(
      'unsupportedSchemaVersion',
    );
  });

  it('treats a hidden mandatory field as not mandatory, and says so (never rejects for it)', () => {
    const result = resolved(
      serverDoc((doc) => {
        const bed = visitField(doc, 'bedNumber');
        bed.isMandatory = true;
        bed.isEnabled = false;
      }),
    );
    expect(result.issues).toEqual([{ kind: 'normalised', path: 'visitDetails.admission.bedNumber', reason: 'hiddenNotMandatory' }]);
    expect(result.config.fields['visitDetails.admission.bedNumber']).toMatchObject({ isEnabled: false, isMandatory: false });
  });

  it('keeps Setup LOCATION shown and mandatory when a document hides it: the setup key and every sync hang on it', () => {
    const result = resolved(serverDoc((doc) => (field(doc, 'setup', 'location').isEnabled = false)));
    expect(result.issues).toContainEqual({ kind: 'normalised', path: 'setup.location', reason: 'notHideable' });
    expect(result.config.fields['setup.location']).toMatchObject({ isEnabled: true, isMandatory: true });
  });

  it('keeps Setup LOCATION mandatory when a document hides it the usual way, or leaves it shown but optional', () => {
    const hiddenOptional = resolved(
      serverDoc((doc) => {
        const location = field(doc, 'setup', 'location');
        location.isEnabled = false;
        location.isMandatory = false;
      }),
    );
    expect(hiddenOptional.config.fields['setup.location']).toMatchObject({ isEnabled: true, isMandatory: true });
    const shownOptional = resolved(serverDoc((doc) => (field(doc, 'setup', 'location').isMandatory = false)));
    expect(shownOptional.issues).toContainEqual({ kind: 'normalised', path: 'setup.location', reason: 'lockedMandatory' });
    expect(shownOptional.config.fields['setup.location']).toMatchObject({ isEnabled: true, isMandatory: true });
  });

  it('hiding a locked Stage 1/2 field, or disabling its option, is ignored for that flag only', () => {
    const hidden = resolved(serverDoc((doc) => (field(doc, 'stage2', 'posture').isEnabled = false)));
    expect(hidden.issues).toContainEqual({ kind: 'dropped', path: 'stage2.posture', reason: 'lockedFieldHidden' });
    expect(hidden.config.fields['stage2.posture'].isEnabled).toBe(true);
    const companion = resolved(serverDoc((doc) => (field(doc, 'stage1', 'companion').options![0].isEnabled = false)));
    expect(companion.issues).toEqual([expect.objectContaining({ kind: 'dropped', reason: 'lockedOptionDisabled' })]);
    expect(companion.config.fields['stage1.companion'].options![0].isEnabled).toBe(true);
  });

  it('hiding any field on a clinical screen (interim lock) is ignored, e.g. the maternal-death reason', () => {
    const deathReason = resolved(
      serverDoc((doc) => {
        const reason = doc.screens.stage1End.fields.find((entry) => entry.key === 'endFirstStageMotherDeathReason')!;
        reason.isEnabled = false;
      }),
    );
    expect(deathReason.issues).toContainEqual({ kind: 'dropped', path: 'stage1End.endFirstStageMotherDeathReason', reason: 'lockedFieldHidden' });
    expect(deathReason.config.fields['stage1End.endFirstStageMotherDeathReason'].isEnabled).toBe(true);
    const stage3Option = resolved(
      serverDoc((doc) => {
        doc.screens.stage3.sections[0].fields.find((entry) => entry.key === 'modeOfDelivery')!.options![0].isEnabled = false;
      }),
    );
    expect(stage3Option.issues).toEqual([expect.objectContaining({ kind: 'dropped', reason: 'lockedOptionDisabled' })]);
  });

  it('allows hiding a field that is not locked', () => {
    const result = resolved(
      serverDoc((doc) => {
        const middleName = doc.screens.registration.sections[0].fields.find((entry) => entry.key === 'middleName')!;
        middleName.isEnabled = false;
      }),
    );
    expect(result.config.fields['registration.personal.middleName'].isEnabled).toBe(false);
  });

  it('min not below max puts back both bounds of that field only; minLength above maxLength puts back both lengths', () => {
    const range = resolved(serverDoc((doc) => (field(doc, 'stage1', 'pulse').validation = { min: 200, max: 100 })));
    expect(range.issues).toEqual([{ kind: 'dropped', path: 'stage1.pulse', reason: 'minNotBelowMax' }]);
    expect(range.config.fields['stage1.pulse'].validation).toEqual(resolveFallback().fields['stage1.pulse'].validation);
    const lengths = resolved(
      serverDoc((doc) => {
        const name = doc.screens.registration.sections[0].fields.find((entry) => entry.key === 'firstName')!;
        name.validation = { ...name.validation, minLength: 5, maxLength: 2, pattern: '^[A-Z]' };
      }),
    );
    expect(lengths.issues).toEqual([{ kind: 'dropped', path: 'registration.personal.firstName', reason: 'minLengthAboveMaxLength' }]);
    const first = lengths.config.fields['registration.personal.firstName'].validation;
    expect(first?.minLength).toBe(resolveFallback().fields['registration.personal.firstName'].validation?.minLength);
    expect(first?.pattern).toBe('^[A-Z]');
  });

  it('a care team with more slots than maxSlots goes back to the app care team', () => {
    const result = resolved(serverDoc((doc) => (doc.screens.visitDetails.careTeam.maxSlots = 1)));
    expect(result.issues).toEqual([{ kind: 'dropped', path: 'screens.visitDetails.careTeam', reason: 'careTeamSlots' }]);
    expect(result.config.document.screens.visitDetails.careTeam).toEqual(resolveFallback().document.screens.visitDetails.careTeam);
  });

  it('a date limit that points at a field the app does not have is put back; the field\'s other rules stay', () => {
    const result = resolved(
      serverDoc((doc) => {
        const date = doc.screens.visitDetails.sections.flatMap((section) => section.fields).find((field) => field.key === 'rupturedMembranesDate')!;
        date.validation = { ...date.validation, maxDate: { value: -1, unit: 'days' }, minDate: { field: 'visitDetails.nope' } };
      }),
    );
    expect(result.issues).toContainEqual({ kind: 'dropped', path: 'visitDetails.labourDetails.rupturedMembranesDate', reason: 'unknownDateField' });
    const kept = result.config.fields['visitDetails.labourDetails.rupturedMembranesDate'].validation;
    expect(kept?.minDate).toEqual(resolveFallback().fields['visitDetails.labourDetails.rupturedMembranesDate'].validation?.minDate);
  });

  it('a document without exactly one default language: the language list goes back to the app list', () => {
    const result = resolved(serverDoc((doc) => doc.locale.languages.forEach((language) => (language.isDefault = true))));
    expect(result.issues).toEqual([{ kind: 'dropped', path: 'locale.languages', reason: 'oneDefaultLanguage' }]);
    expect(result.config.document.locale.languages).toEqual(example.locale.languages);
  });
});

describe('values used with a warning', () => {
  it('drops a pattern that does not compile', () => {
    const result = resolved(
      serverDoc((doc) => {
        doc.screens.registration.sections[0].fields.find((entry) => entry.key === 'firstName')!.validation!.pattern = '([a-z';
      }),
    );
    expect(result.issues).toEqual([{ kind: 'invalidPattern', path: 'registration.personal.firstName' }]);
    expect(result.config.fields['registration.personal.firstName'].validation?.pattern).toBeNull();
  });

  it('reports a server range as awaiting clinical sign-off, and keeps the code layers, while sign-off is off', () => {
    const result = resolved(serverDoc((doc) => (field(doc, 'stage1', 'pulse').validation = { min: 40, max: 200, unit: 'bpm' })));
    expect(result.issues).toEqual([{ kind: 'notApplied', path: 'stage1.pulse', reason: 'awaitingClinicalSignOff' }]);
    expect(result.config.ranges.stage1.pulse).toMatchObject({ min: 30, max: 250 });
  });

  it('says when a changed value is not applied by this app version', () => {
    const result = resolved(
      serverDoc((doc) => {
        field(doc, 'stage1', 'pulse').alert = { min: 50, minInclusive: true, max: 120, maxInclusive: false };
        field(doc, 'stage1', 'contractionsPer10Min').validation = { min: 1, max: 8 };
      }),
    );
    expect(result.issues).toEqual([
      { kind: 'notApplied', path: 'stage1.contractionsPer10Min', reason: 'noPackageRange' },
      { kind: 'notApplied', path: 'stage1.pulse', reason: 'awaitingClinicalSignOff' },
    ]);
    expect(result.config.alerts.stage1.pulse).toMatchObject({ below: 60, atOrAbove: 120 });
  });
});

describe('tolerating small server mistakes without rejecting the document', () => {
  it('uses the fallback value for a null the contract has no null for', () => {
    const result = resolved(serverDoc((doc) => ((doc.features.chat as unknown as { isEnabled: null }).isEnabled = null)));
    expect(result.issues).toEqual([{ kind: 'nullReplaced', path: 'features.chat.isEnabled' }]);
    expect(result.config.document.features.chat.isEnabled).toBe(example.features.chat.isEnabled);
  });

  it('keeps a null where the contract allows one', () => {
    const result = resolved(serverDoc((doc) => (doc.locale.calendar = null)));
    expect(result.issues).toEqual([]);
  });

  it('drops a label key that is not a language code, keeping the rest of the label', () => {
    const result = resolved({
      schemaVersion: 1,
      configVersion: 2,
      screens: { setup: { fields: [{ key: 'location', label: { e: 'x', hi: 'स्थान', 'en-IN': 'Place' } }] } },
    });
    expect(result.issues).toEqual([{ kind: 'invalidLabelKey', path: 'screens.setup.fields[0].label.e' }]);
    expect(result.config.fields['setup.location'].label).toMatchObject({ hi: 'स्थान', 'en-IN': 'Place' });
  });

  it('drops a pattern that is too long, and checks the patterns of inputs too', () => {
    const result = resolved(
      serverDoc((doc) => {
        doc.screens.registration.sections[0].fields.find((entry) => entry.key === 'firstName')!.validation!.pattern = `^${'a'.repeat(MAX_PATTERN_LENGTH)}$`;
        field(doc, 'stage1', 'oxytocin').inputs![0].validation = { ...field(doc, 'stage1', 'oxytocin').inputs![0].validation, pattern: '([a-z' };
      }),
    );
    expect(result.issues).toEqual([
      { kind: 'invalidPattern', path: 'registration.personal.firstName' },
      { kind: 'invalidPattern', path: 'stage1.oxytocin.oxytocinStrength' },
    ]);
  });

  it('keeps the first of two languages or medicines that repeat', () => {
    const result = resolved(
      serverDoc((doc) => {
        doc.locale.languages.push({ ...doc.locale.languages[1], isDefault: false });
        doc.masterData.medicines.push(doc.masterData.medicines[0]);
      }),
    );
    expect(result.issues).toEqual([
      { kind: 'duplicateEntry', path: `locale.languages[${example.locale.languages[1].code}]` },
      { kind: 'duplicateEntry', path: expect.stringMatching(/^masterData\.medicines\[/) },
    ]);
    expect(result.config.document.locale.languages).toHaveLength(example.locale.languages.length);
    expect(result.config.document.masterData.medicines).toHaveLength(example.masterData.medicines.length);
  });

  it('says when a whole screen, feature or top-level section is unknown to this app', () => {
    const result = resolved({
      schemaVersion: 1,
      configVersion: 2,
      appointments: { isEnabled: true },
      features: { telepharmacy: { isEnabled: true } },
      screens: { pncVisit: { fields: [] } },
    });
    expect(result.issues).toEqual([
      { kind: 'unknownEntry', path: 'appointments' },
      { kind: 'unknownEntry', path: 'features.telepharmacy' },
      { kind: 'unknownEntry', path: 'screens.pncVisit' },
    ]);
  });

  it('never changes the document it was given', () => {
    const sent = serverDoc((doc) => ((doc.features.chat as unknown as { isEnabled: null }).isEnabled = null));
    const before = JSON.stringify(sent);
    resolved(sent);
    expect(JSON.stringify(sent)).toBe(before);
    expect(JSON.stringify(fallback)).toBe(JSON.stringify(example));
  });
});

describe('clinical numbers once signed off (applyClinicalOverrides: true)', () => {
  const SIGNED_OFF = { ...OPTIONS, applyClinicalOverrides: true } as const;
  const resolvedSignedOff = (sent: unknown) => {
    const result = resolveConfig(sent, SIGNED_OFF);
    if (result.kind !== 'resolved') throw new Error(`rejected: ${JSON.stringify(result.issues)}`);
    return result;
  };

  it('applies a server range to its own stage only', () => {
    const result = resolvedSignedOff(serverDoc((doc) => (field(doc, 'stage1', 'pulse').validation = { min: 40, max: 200, unit: 'bpm' })));
    expect(result.issues).toEqual([]);
    expect(result.config.ranges.stage1.pulse).toMatchObject({ min: 40, max: 200 });
    expect(result.config.ranges.stage2.pulse).toMatchObject({ min: 30, max: 250 });
  });

  it('clamps a range outside its outer limit', () => {
    const result = resolvedSignedOff(serverDoc((doc) => (field(doc, 'stage1', 'pulse').validation = { min: 30, max: 5000 })));
    expect(result.config.ranges.stage1.pulse.max).toBe(999);
    expect(result.issues).toEqual([
      { kind: 'range', stage: 'stage1', issue: { kind: 'clamped', id: 'pulse', bound: 'max', value: 5000, usedValue: 999 } },
    ]);
  });

  it('never applies a range sent in another unit', () => {
    const result = resolvedSignedOff(serverDoc((doc) => (field(doc, 'stage1', 'temperature').validation = { min: 32, max: 42.5, unit: 'degC', decimals: 1 })));
    expect(result.issues).toEqual([
      { kind: 'range', stage: 'stage1', issue: { kind: 'unitMismatch', id: 'temperature', sent: 'degC', expected: 'degF' } },
    ]);
    expect(result.config.ranges.stage1.temperature).toMatchObject({ min: 89.6, max: 109 });
  });

  it('applies an alert number inside the stage range, and refuses one outside it', () => {
    const ok = resolvedSignedOff(serverDoc((doc) => (field(doc, 'stage1', 'pulse').alert = { min: 60, minInclusive: true, max: 130, maxInclusive: false })));
    expect(ok.issues).toEqual([]);
    expect(ok.config.alerts.stage1.pulse).toMatchObject({ below: 60, atOrAbove: 130 });
    expect(ok.config.alerts.stage2.pulse).toMatchObject({ atOrAbove: 120 });

    const outside = resolvedSignedOff(serverDoc((doc) => (field(doc, 'stage1', 'pulse').alert = { min: 60, minInclusive: true, max: 300, maxInclusive: false })));
    expect(outside.issues).toEqual([
      { kind: 'alert', stage: 'stage1', issue: expect.objectContaining({ kind: 'outsideInputRange', id: 'pulse', value: 300 }) },
    ]);
    expect(outside.config.alerts.stage1.pulse).toMatchObject({ atOrAbove: 120 });
  });

  it('applies the risk numbers, with their guardrails', () => {
    const result = resolvedSignedOff({ schemaVersion: 1, configVersion: 2, riskScore: { redObs: 2, mediumFrom: 9 } });
    expect(result.issues).toEqual([{ kind: 'risk', issue: { kind: 'cutOffsCrossed', mediumFrom: 9, highAbove: 3.5 } }]);
    expect(result.config.riskScore).toMatchObject({ redObs: 2, mediumFrom: 0.5, highAbove: 3.5 });
  });
});

describe('clinical numbers equal to the code layers', () => {
  it('are not overrides: the example (Android values) resolves with no issues either way', () => {
    for (const applyClinicalOverrides of [false, true]) {
      const result = resolveConfig({ ...example, riskScore: { redObs: 1, cervixStalled: 2, highAbove: 3.5, mediumFrom: 0.5 } }, { ...OPTIONS, applyClinicalOverrides });
      expect(result.kind).toBe('resolved');
      expect(result.issues).toEqual([]);
    }
  });

  it('a server risk score is awaiting sign-off while it is off', () => {
    expect(resolved({ schemaVersion: 1, configVersion: 2, riskScore: { redObs: 2 } }).issues).toEqual([
      { kind: 'notApplied', path: 'riskScore', reason: 'awaitingClinicalSignOff' },
    ]);
  });
});

describe('fallbackIsParsed', () => {
  const parsedFallback = publishedConfigSchema.parse(structuredClone(example));

  it('gives the same config as validating the fallback, without the zod pass', () => {
    const validated = resolveConfig(null, { profile: 'default', fallback: parsedFallback });
    const trusted = resolveConfig(null, { profile: 'default', fallback: parsedFallback, fallbackIsParsed: true });
    expect(trusted).toEqual(validated);
  });

  it('still validates every server document', () => {
    const result = resolveConfig(
      { schemaVersion: 1, configVersion: 2, features: { stage4: { isEnabled: 'yes' } } },
      { profile: 'default', fallback: parsedFallback, fallbackIsParsed: true },
    );
    // Still validated (the wrong type is found and put back), not trusted.
    expect(result).toMatchObject({ kind: 'resolved', issues: [{ kind: 'dropped', path: 'features.stage4', reason: 'structure' }] });
  });

  it('a document-level fault still rejects', () => {
    const result = resolveConfig({ schemaVersion: 1, configVersion: 'x' }, { profile: 'default', fallback: parsedFallback, fallbackIsParsed: true });
    expect(result.kind).toBe('rejected');
  });
});
