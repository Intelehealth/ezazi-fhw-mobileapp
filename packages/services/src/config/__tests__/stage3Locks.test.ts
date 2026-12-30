import { describe, it, expect } from 'vitest';
import { DELIVERY_FIELDS } from '@ezazi/clinical-rules';
import { FIELD_PATHS, LOCKED_MANDATORY_FIELDS, isHideable, isLockedMandatory, type PublishedConfig } from '@ezazi/schemas';
import { DELIVERY_FIELD_PATH } from '../stage3Paths';
import { resolved, sectionField, serverDoc } from './testDocs';

const STAGE3_PATHS = FIELD_PATHS.filter((path) => path.startsWith('stage3.'));
const stage3 = (doc: PublishedConfig, path: string) => {
  const [, section, key] = path.split('.');
  return sectionField(doc, 'stage3', section, key);
};

describe('Stage 3 config paths', () => {
  it('map every delivery input to a distinct, existing config path, and every Stage 3 path to an input', () => {
    const mapped = Object.values(DELIVERY_FIELD_PATH);
    expect(new Set(mapped).size).toBe(mapped.length);
    expect([...mapped].sort()).toEqual([...STAGE3_PATHS].sort());
  });
});

describe('Stage 3 locked mandatory (Android requires the field)', () => {
  const lockedInPackage = DELIVERY_FIELDS.filter((def) => def.required !== 'optional').map((def) => DELIVERY_FIELD_PATH[def.id]);
  const optionalInPackage = DELIVERY_FIELDS.filter((def) => def.required === 'optional').map((def) => DELIVERY_FIELD_PATH[def.id]);

  it('locks exactly the inputs the clinical-rules package requires', () => {
    const lockedStage3 = LOCKED_MANDATORY_FIELDS.filter((path) => path.startsWith('stage3.'));
    expect([...lockedStage3].sort()).toEqual([...lockedInPackage].sort());
  });

  it('leaves the two inputs Android makes optional unlocked', () => {
    expect(optionalInPackage.sort()).toEqual([
      'stage3.newbornDetails.typeOfStillbirth',
      'stage3.placentaAndMembranes.placentaCordAbnormality',
    ]);
    for (const path of optionalInPackage) expect(isLockedMandatory(path)).toBe(false);
  });

  it.each(lockedInPackage)('makes %s mandatory again when a document makes it optional', (path) => {
    const result = resolved(serverDoc((doc) => (stage3(doc, path).isMandatory = false)));
    expect(result.issues).toContainEqual({ kind: 'normalised', path, reason: 'lockedMandatory' });
    expect(result.config.fields[path as keyof typeof result.config.fields].isMandatory).toBe(true);
  });

  it.each(optionalInPackage)('lets a document make the optional input %s mandatory or optional', (path) => {
    resolved(serverDoc((doc) => (stage3(doc, path).isMandatory = false)));
    resolved(serverDoc((doc) => (stage3(doc, path).isMandatory = true)));
  });
});

describe('Stage 3 hiding and option values', () => {
  it.each(STAGE3_PATHS)('ignores hiding %s (no Stage 3 field is hideable): it stays shown, the document is used', (path) => {
    expect(isHideable(path)).toBe(false);
    const result = resolved(serverDoc((doc) => (stage3(doc, path).isEnabled = false, (stage3(doc, path).isMandatory = false))));
    expect(result.issues).toContainEqual({ kind: 'dropped', path, reason: 'lockedFieldHidden' });
    expect(result.config.fields[path].isEnabled).toBe(true);
  });

  it('ignores disabling an option of a Stage 3 field: the option stays enabled', () => {
    const result = resolved(serverDoc((doc) => (stage3(doc, 'stage3.placentaAndMembranes.placentaStatus').options![1].isEnabled = false)));
    expect(result.issues).toEqual([expect.objectContaining({ kind: 'dropped', reason: 'lockedOptionDisabled' })]);
    expect(result.config.fields['stage3.placentaAndMembranes.placentaStatus'].options![1].isEnabled).toBe(true);
  });

  it('keeps the stored value of an option: a renamed or added value is dropped, the Android one stays', () => {
    const doc = serverDoc((d) => {
      const options = stage3(d, 'stage3.placentaAndMembranes.placentaStatus').options!;
      options[0].value = 'Fully delivered';
      options.push({ value: 'Partly', isEnabled: true });
    });
    const result = resolved(doc);
    const values = result.config.fields['stage3.placentaAndMembranes.placentaStatus'].options!.map((option) => option.value);
    expect(values).toEqual(['Complete', 'Retained']);
    expect(result.issues.filter((issue) => issue.kind === 'unknownEntry')).toHaveLength(2);
  });

  it('lets a document change only the label of an option', () => {
    const result = resolved(
      serverDoc((d) => {
        stage3(d, 'stage3.placentaAndMembranes.placentaStatus').options![0].label = { en: 'Whole placenta' };
      }),
    );
    expect(result.config.fields['stage3.placentaAndMembranes.placentaStatus'].options![0]).toMatchObject({
      value: 'Complete',
      label: { en: 'Whole placenta' },
    });
  });
});
