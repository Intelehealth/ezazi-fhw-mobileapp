import { describe, it, expect } from 'vitest';
import type { PublishedConfig } from '@ezazi/schemas';
import { CLINICAL_SCREENS } from '../lockedFields';
import { field, rejectedWith, resolved, sectionField, serverDoc } from './testDocs';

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

  it.each(hide)('rejects hiding the field %s', (path, pick) => {
    expect(rejectedWith(serverDoc((doc) => (pick(doc).isEnabled = false)))).toContainEqual({
      kind: 'invariant',
      rule: 'lockedFieldHidden',
      path,
    });
  });

  it.each([
    ['stage3', 'deliveryDetails'],
    ['stage3', 'placentaAndMembranes'],
    ['stage3', 'newbornDetails'],
    ['stage4', 'womanMonitoring'],
    ['stage4', 'newbornMonitoring'],
  ] as const)('rejects hiding the whole section %s.%s', (screen, key) => {
    const issues = rejectedWith(
      serverDoc((doc) => (doc.screens[screen].sections.find((section) => section.key === key)!.isEnabled = false)),
    );
    expect(issues).toEqual([{ kind: 'invariant', rule: 'lockedSectionHidden', path: `${screen}.${key}` }]);
  });

  it('rejects disabling an option on Stage 4 and End Stage 4', () => {
    const newborn = rejectedWith(serverDoc((doc) => (sectionField(doc, 'stage4', 'newbornMonitoring', 'grunting').options![0].isEnabled = false)));
    expect(newborn).toEqual([expect.objectContaining({ rule: 'lockedOptionDisabled' })]);
    const status = rejectedWith(serverDoc((doc) => (field(doc, 'stage4End', 'motherStatus').options![0].isEnabled = false)));
    expect(status).toEqual([expect.objectContaining({ rule: 'lockedOptionDisabled' })]);
  });

  it('does not lock a section of a non-clinical screen (registration)', () => {
    resolved(serverDoc((doc) => (doc.screens.registration.sections[doc.screens.registration.sections.length - 1].isEnabled = false)));
  });
});
