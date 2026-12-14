import { describe, it, expect } from 'vitest';
import example from '@ezazi/schemas/examples/publishedConfig.example.json';
import { resolveConfig } from '../resolve';
import { MAX_OPTIONS } from '@ezazi/schemas';
import { unitOf } from '../tolerate';
import { OPTIONS, field, resolved, sectionField, serverDoc } from './testDocs';

describe('field-level tolerance (ADR-0009): the unit put back for a fault', () => {
  it.each([
    [['screens', 'stage1', 'fields', 3, 'validation', 'min'], ['screens', 'stage1', 'fields', 3]],
    [['screens', 'stage3', 'sections', 1, 'fields', 4, 'options', 2, 'isEnabled'], ['screens', 'stage3', 'sections', 1, 'fields', 4]],
    [['screens', 'stage3', 'sections', 1, 'repeat', 'maxCount'], ['screens', 'stage3', 'sections', 1, 'repeat']],
    [['screens', 'visitDetails', 'careTeam', 'slots', 2, 'key'], ['screens', 'visitDetails', 'careTeam', 'slots', 2]],
    [['screens', 'visitDetails', 'parityVsAge', 'isEnabled'], ['screens', 'visitDetails', 'parityVsAge']],
    [['masterData', 'medicines', 7, 'name'], ['masterData', 'medicines', 7]],
    [['masterData', 'medicines'], ['masterData', 'medicines']],
    [['features', 'chat', 'roles', 0], ['features', 'chat']],
    [['branding', 'logos', 1, 'url'], ['branding', 'logos', 1]],
    [['auth', 'passwordPolicy', 'minLength'], ['auth', 'passwordPolicy']],
  ])('%j → %j', (path, unit) => {
    expect(unitOf(path)).toEqual(unit);
  });

  it.each([[['schemaVersion']], [['configVersion']], [['profile', 'id']], [[]]])('%j is document-level (null)', (path) => {
    expect(unitOf(path)).toBeNull();
  });
});

describe('field-level tolerance: whole-document rejection is kept for document-level faults only', () => {
  const rejects = (sent: unknown) => expect(resolveConfig(sent, OPTIONS).kind).toBe('rejected');

  it('not an object, unsupported schemaVersion, bad configVersion', () => {
    rejects('x');
    rejects({ schemaVersion: 9, configVersion: 2 });
    rejects({ schemaVersion: 1, configVersion: 0 });
  });

  it('a wrong profile block is document-level', () => {
    rejects({ schemaVersion: 1, configVersion: 2, profile: { id: 7 } });
  });
});

describe('field-level tolerance: one bad field never costs the others', () => {
  it('a list over its cap puts back that field only', () => {
    const many = Array.from({ length: MAX_OPTIONS + 1 }, (_, i) => ({ value: `v${i}`, isEnabled: true }));
    const result = resolved(
      serverDoc((doc) => {
        (field(doc, 'stage1', 'companion') as unknown as { options: unknown }).options = many;
        field(doc, 'stage1', 'posture').label = { en: 'Position' };
      }),
    );
    expect(result.config.fields['stage1.companion'].options).toEqual(
      resolveConfig(null, OPTIONS).kind === 'resolved' ? resolved(null).config.fields['stage1.companion'].options : undefined,
    );
    expect(result.config.fields['stage1.posture'].label).toEqual({ en: 'Position' });
  });

  it('bad fields on different screens (a shape fault, a range, a hidden locked field, a hidden locked option) are each put back', () => {
    const result = resolved(
      serverDoc((doc) => {
        (field(doc, 'setup', 'location') as unknown as { isMandatory: number }).isMandatory = 3;
        field(doc, 'stage1', 'pulse').validation = { min: 9, max: 9 };
        sectionField(doc, 'stage3', 'newbornDetails', 'sex').isEnabled = false;
        sectionField(doc, 'stage3', 'placentaAndMembranes', 'placentaStatus').options![0].isEnabled = false;
        doc.features.stage4.isEnabled = false;
      }),
    );
    const reasons = result.issues.filter((issue) => issue.kind === 'dropped').map((issue) => (issue as { reason: string }).reason);
    expect(reasons.sort()).toEqual(['lockedFieldHidden', 'lockedOptionDisabled', 'minNotBelowMax', 'structure']);
    expect(result.config.fields['stage3.newbornDetails.sex'].isEnabled).toBe(true);
    expect(result.config.document.features.stage4.isEnabled).toBe(false);
    expect(result.config.origin).toBe('server');
  });

  it('is repeatable: resolving the same document twice gives the same result, and the sent document is not changed', () => {
    const sent = serverDoc((doc) => (field(doc, 'stage1', 'pulse').validation = { min: 200, max: 100 }));
    const before = JSON.stringify(sent);
    const first = resolved(sent);
    expect(resolved(sent)).toEqual(first);
    expect(JSON.stringify(sent)).toBe(before);
  });

  it('a fault the fallback itself has is not the server\'s: the document is rejected, never looped on', () => {
    const broken = structuredClone(example) as unknown as { features: { stage4: { isEnabled: unknown } } };
    broken.features.stage4.isEnabled = 'yes';
    const result = resolveConfig({ schemaVersion: 1, configVersion: 2 }, { profile: 'default', fallback: broken });
    expect(result.kind).toBe('rejected');
  });
});
