import { describe, expect, it } from 'vitest';
import { resolved } from './testDocs';

/** A partial server document: only what the test names, the rest comes from the fallback. */
const sent = (screens: Record<string, unknown>) => ({ schemaVersion: 1, configVersion: 2, screens });
const personalField = (key: string, rest: Record<string, unknown>) =>
  sent({ registration: { sections: [{ key: 'personal', fields: [{ key, ...rest }] }] } });
const mobileRules = (validation: Record<string, unknown>) =>
  resolved(personalField('mobileNumber', { validation })).config.fields['registration.personal.mobileNumber'].validation;

// Fallback (test example) mobile number: Number, exactly 10, +91.
describe('form-screen text rules: rule by rule, the server wins', () => {
  it('replaces only the rules the server sends; the rest stay from the fallback', () => {
    expect(mobileRules({ maxLength: 11 })).toMatchObject({ inputType: 'Number', minLength: 10, maxLength: 11, callingCode: '+91' });
  });

  it('applies a looser server rule', () => {
    expect(mobileRules({ minLength: 7, maxLength: 11 })).toMatchObject({ minLength: 7, maxLength: 11 });
    expect(mobileRules({ inputType: 'Text' })).toMatchObject({ inputType: 'Text', minLength: 10, maxLength: 10 });
  });

  it("drops the fallback bound that contradicts the server's, instead of rejecting the document", () => {
    const below = resolved(personalField('mobileNumber', { validation: { maxLength: 8 } }));
    expect(below.config.fields['registration.personal.mobileNumber'].validation).not.toHaveProperty('minLength');
    expect(below.config.fields['registration.personal.mobileNumber'].validation).toMatchObject({ maxLength: 8, inputType: 'Number' });
    expect(mobileRules({ minLength: 12 })).toMatchObject({ minLength: 12 });
    expect(mobileRules({ minLength: 12 })).not.toHaveProperty('maxLength');
  });

  it('keeps every fallback rule when the server sends none for the field', () => {
    const result = resolved(personalField('mobileNumber', { isMandatory: true, validation: { callingCode: '+977' } }));
    expect(result.config.fields['registration.personal.mobileNumber']).toMatchObject({
      isMandatory: true,
      validation: { inputType: 'Number', minLength: 10, maxLength: 10, callingCode: '+977' },
    });
  });

  it('a server document that contradicts itself puts back that field\'s two lengths (not the document)', () => {
    const result = resolved(personalField('mobileNumber', { validation: { minLength: 9, maxLength: 8 } }));
    expect(result.issues).toContainEqual(expect.objectContaining({ kind: 'dropped', reason: 'minLengthAboveMaxLength' }));
  });

  it('leaves the clinical screens as they were (no bound is dropped there)', () => {
    const result = resolved(
      sent({ stage1End: { fields: [{ key: 'endFirstStageMotherDeathReason', validation: { inputType: 'Text' } }] } }),
    );
    expect(result.config.fields['stage1End.endFirstStageMotherDeathReason'].validation).toMatchObject({ maxLength: 300 });
  });
});
