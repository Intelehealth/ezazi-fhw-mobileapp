import { STAGE2_OUTCOME } from '@ezazi/clinical-rules';

import { stage2Choice } from '../EndStageDialogs';

/** End Stage 2's one choice: a card, or "Other" with a comment (single choice, Figma 1:11811). */
describe('stage2Choice', () => {
  it('a card is the choice, whatever the comment holds', () => {
    expect(stage2Choice({ choice: STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM, otherComment: '' })).toBe('stage3EarlyPostpartum');
    expect(stage2Choice({ choice: STAGE2_OUTCOME.MOTHER_DEATH, otherComment: '' })).toBe('motherDeath');
    expect(stage2Choice({ choice: STAGE2_OUTCOME.REFER_TO_ICU, otherComment: '' })).toBe('referToIcu');
  });

  it('"Other" is the choice once its comment has text', () => {
    expect(stage2Choice({ choice: STAGE2_OUTCOME.OTHER, otherComment: 'went home' })).toBe('other');
  });

  it('"Other" with a blank comment is no choice (PD-2, 2026-12-12: empty or only spaces)', () => {
    expect(stage2Choice({ choice: STAGE2_OUTCOME.OTHER, otherComment: '   ' })).toBeNull();
    expect(stage2Choice({ choice: STAGE2_OUTCOME.OTHER, otherComment: '' })).toBeNull();
  });

  it('nothing picked is no choice, whatever the comment holds (the opening state, as Android; 2026-12-14)', () => {
    expect(stage2Choice({ choice: null, otherComment: '' })).toBeNull();
  });
});
