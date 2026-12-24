import { describe, expect, it } from 'vitest';
import { toHelpTourSteps } from '../../utils/help-tour';

function published(value: unknown) {
  return {
    themeConfig: [{ key: 'helpTourConfig', value, defaultValue: '[]' }],
  };
}

describe('toHelpTourSteps', () => {
  it("reads the steps out of the published themeConfig's JSON string", () => {
    expect(
      toHelpTourSteps(
        published(
          JSON.stringify([
            { content: 'Welcome' },
            {
              title: 'Profile',
              content: 'Your profile',
              target: '.user-info-wrap',
            },
          ])
        )
      )
    ).toEqual([
      { content: 'Welcome' },
      { title: 'Profile', content: 'Your profile', target: '.user-info-wrap' },
    ]);
  });

  it('reads an array too, and skips steps without text', () => {
    expect(
      toHelpTourSteps(
        published([{ content: '  ' }, 'step', { content: 'Hi', target: '' }])
      )
    ).toEqual([{ content: 'Hi' }]);
  });

  it('is no tour when the config or its JSON is unreadable', () => {
    expect(toHelpTourSteps(published('[{'))).toEqual([]);
    expect(toHelpTourSteps(published('{}'))).toEqual([]);
    expect(toHelpTourSteps({ themeConfig: [] })).toEqual([]);
    expect(toHelpTourSteps('<!doctype html>')).toEqual([]);
  });
});
