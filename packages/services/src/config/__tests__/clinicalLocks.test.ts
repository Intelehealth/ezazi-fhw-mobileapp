import { describe, it, expect } from 'vitest';
import type { PublishedConfig } from '@ezazi/schemas';
import { CLINICAL_SCREENS } from '../lockedFields';
import { field, resolved, sectionField, serverDoc } from './testDocs';

describe('interim clinical locks, on every clinical screen', () => {
  it('covers exactly the seven clinical screens', () => {
    expect([...CLINICAL_SCREENS].sort()).toEqual(['stage1', 'stage1End', 'stage2', 'stage2End', 'stage3', 'stage4', 'stage4End']);
  });

  const hide: [string, (doc: PublishedConfig) => { isEnabled: boolean }][] = [
    ['stage1.posture', (doc) => field(doc, 'stage1', 'posture')],
    ['stage2.posture', (doc) => field(doc, 'stage2', 'posture')],
    ['stage1End.endFirstStageMotherDeathReason', (doc) => field(doc, 'stage1End', 'endFirstStageMotherDeathReason')],
    ['stage2End.endSecondStageMotherDeathReason', (doc) => field(doc, 'stage2End', 'endSecondStageMotherDeathReason')],
    ['stage3.newbornDetails.typeOfBirth', (doc) => sectionField(doc, 'stage3', 'newbornDetails', 'typeOfBirth')],
    ['stage4.womanMonitoring.pulse', (doc) => sectionField(doc, 'stage4', 'womanMonitoring', 'pulse')],
    ['stage4End.motherStatus', (doc) => field(doc, 'stage4End', 'motherStatus')],
  ];

  it.each(hide)('ignores hiding the field %s: it stays shown, logged, the document is used', (path, pick) => {
    const result = resolved(serverDoc((doc) => ((pick(doc).isEnabled = false), (doc.features.chat.isEnabled = false))));
    expect(result.issues).toContainEqual({ kind: 'dropped', path, reason: 'lockedFieldHidden' });
    expect(result.config.fields[path as keyof typeof result.config.fields].isEnabled).toBe(true);
    expect(result.config.document.features.chat.isEnabled).toBe(false); // the rest of the document is applied
  });

  it.each([
    ['stage3', 'deliveryDetails'],
    ['stage3', 'placentaAndMembranes'],
    ['stage3', 'newbornDetails'],
    ['stage4', 'womanMonitoring'],
    ['stage4', 'newbornMonitoring'],
  ] as const)('ignores hiding the whole section %s.%s: it stays shown', (screen, key) => {
    const result = resolved(
      serverDoc((doc) => (doc.screens[screen].sections.find((section) => section.key === key)!.isEnabled = false)),
    );
    expect(result.issues).toEqual([{ kind: 'dropped', path: `${screen}.${key}`, reason: 'lockedSectionHidden' }]);
    expect(result.config.document.screens[screen].sections.find((section) => section.key === key)!.isEnabled).toBe(true);
  });

  it('ignores disabling an option on Stage 4 and End Stage 4: the option stays enabled', () => {
    const newborn = resolved(serverDoc((doc) => (sectionField(doc, 'stage4', 'newbornMonitoring', 'grunting').options![0].isEnabled = false)));
    expect(newborn.issues).toEqual([expect.objectContaining({ kind: 'dropped', reason: 'lockedOptionDisabled' })]);
    expect(newborn.config.fields['stage4.newbornMonitoring.grunting'].options![0].isEnabled).toBe(true);
    const status = resolved(serverDoc((doc) => (field(doc, 'stage4End', 'motherStatus').options![0].isEnabled = false)));
    expect(status.issues).toEqual([expect.objectContaining({ kind: 'dropped', reason: 'lockedOptionDisabled' })]);
  });

  it('does not lock a section of a non-clinical screen (registration)', () => {
    resolved(serverDoc((doc) => (doc.screens.registration.sections[doc.screens.registration.sections.length - 1].isEnabled = false)));
  });
});
