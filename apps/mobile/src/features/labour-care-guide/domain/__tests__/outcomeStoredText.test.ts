import {
  MOTHER_DEATH_OUTCOME_LABEL,
  STAGE1_OUTCOME,
  STAGE1_OUTCOMES,
  STAGE2_OUTCOME,
  STAGE2_OUTCOMES,
  decideEndStage1,
} from '@ezazi/clinical-rules';

/**
 * The dialogs and the outcome panel say "Maternal Mortality" (Figma, 2026-12-11); what is recorded stays as Android
 * records it: the ids, the stored English labels and the written obs.
 */
describe('stored outcome text is unchanged by the Maternal Mortality wording', () => {
  it('keeps the ids and the English labels of the outcomes', () => {
    expect(STAGE1_OUTCOME.MOTHER_DEATH).toBe('motherDeath');
    expect(STAGE2_OUTCOME.MOTHER_DEATH).toBe('motherDeath');
    expect(MOTHER_DEATH_OUTCOME_LABEL).toBe('Mother Death');
    expect(STAGE1_OUTCOMES.find((o) => o.id === 'motherDeath')?.androidLabel).toBe('Mother Death');
    expect(STAGE2_OUTCOMES.find((o) => o.id === 'motherDeath')?.androidLabel).toBe('Mother Death');
    expect(STAGE1_OUTCOMES.filter((o) => o.referType !== null).map((o) => o.referType)).toEqual([
      'Refer to other Hospital',
      'Self discharge against Medical Advice',
      'Shift to C-Section',
      'Refer to high dependency unit / ICU',
    ]);
  });

  it('writes the same obs for a mother death (flag, then the reason)', () => {
    const decision = decideEndStage1('motherDeath', { reason: 'PPH' }, Date.UTC(2026, 11, 11));
    expect(decision).toMatchObject({ kind: 'completeVisit' });
    expect(decision.kind === 'completeVisit' ? decision.obs.map((o) => o.value) : []).toEqual([expect.any(String), 'PPH']);
  });

  it('writes the English referral label for a referral, whatever the screen says', () => {
    const decision = decideEndStage1('referToIcu', {}, Date.UTC(2026, 11, 11));
    expect(decision.kind === 'completeVisit' ? decision.obs.map((o) => o.value) : []).toContain('Refer to high dependency unit / ICU');
  });
});
