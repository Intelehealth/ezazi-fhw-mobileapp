import { describe, expect, it } from 'vitest';
import { HIDEABLE_FIELDS, type PublishedConfig } from '@ezazi/schemas';
import { resolved, serverDoc } from './testDocs';

const personal = (doc: PublishedConfig, key: string) =>
  doc.screens.registration.sections.find((section) => section.key === 'personal')!.fields.find((field) => field.key === key)!;
const visit = (doc: PublishedConfig, key: string) => doc.screens.visitDetails.sections.flatMap((section) => section.fields).find((field) => field.key === key)!;

describe('form-screen fields the admin may not hide (HIDEABLE_FIELDS)', () => {
  it('keeps a non-hideable field shown, and mandatory when it was sent mandatory', () => {
    const result = resolved(
      serverDoc((doc) => {
        personal(doc, 'firstName').isEnabled = false;
        personal(doc, 'firstName').isMandatory = true;
        visit(doc, 'totalBirth').isEnabled = false;
      }),
    );
    expect(result.config.fields['registration.personal.firstName']).toMatchObject({ isEnabled: true, isMandatory: true });
    expect(result.config.fields['visitDetails.obstetricHistory.totalBirth'].isEnabled).toBe(true);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        { kind: 'normalised', path: 'registration.personal.firstName', reason: 'notHideable' },
        { kind: 'normalised', path: 'visitDetails.obstetricHistory.totalBirth', reason: 'notHideable' },
      ]),
    );
    expect(result.issues).not.toContainEqual(expect.objectContaining({ reason: 'hiddenNotMandatory' }));
  });

  it('keeps a hidden registration section shown', () => {
    const result = resolved(serverDoc((doc) => (doc.screens.registration.sections[1].isEnabled = false)));
    expect(result.config.document.screens.registration.sections[1].isEnabled).toBe(true);
    expect(result.issues).toContainEqual({ kind: 'normalised', path: 'registration.address', reason: 'notHideable' });
  });

  it('hides a hideable field; mandatory applies only while it is shown', () => {
    const result = resolved(
      serverDoc((doc) => {
        personal(doc, 'middleName').isEnabled = false;
        personal(doc, 'middleName').isMandatory = true;
        visit(doc, 'bedNumber').isEnabled = false;
      }),
    );
    expect(result.config.fields['registration.personal.middleName']).toMatchObject({ isEnabled: false, isMandatory: false });
    expect(result.config.fields['visitDetails.admission.bedNumber'].isEnabled).toBe(false);
    expect(result.issues).not.toContainEqual(expect.objectContaining({ reason: 'notHideable' }));
  });

  it('makes a locked-mandatory field mandatory again, and leaves an ordinary one optional', () => {
    const result = resolved(
      serverDoc((doc) => {
        visit(doc, 'lmp').isMandatory = false;
        visit(doc, 'hospitalId').isMandatory = false;
      }),
    );
    expect(result.config.fields['visitDetails.obstetricHistory.lmp'].isMandatory).toBe(true);
    expect(result.config.fields['visitDetails.admission.hospitalId'].isMandatory).toBe(false);
    expect(result.issues).toContainEqual({ kind: 'normalised', path: 'visitDetails.obstetricHistory.lmp', reason: 'lockedMandatory' });
  });

  it('lists only form-screen fields, as the matrix sheet gives them', () => {
    expect([...HIDEABLE_FIELDS]).toEqual([
      'registration.personal.middleName',
      'registration.address.addressLine2',
      'registration.address.postalCode',
      'visitDetails.admission.hospitalId',
      'visitDetails.admission.bedNumber',
    ]);
  });
});
