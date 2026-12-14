import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { colors } from '@/core/config/theme';
import { HeaderShortcutChips } from '../HeaderShortcutChips';
import { StageStepper } from '../StageStepper';

// 2026-12-14: Figma binds the step strip's filled bars and the View LCG / Postpartum Report labels to the client
// colour (teal on Nepal). Both read colors.primary, which comes from the client profile.
describe('labour and Stage 3 chrome follow the client colour', () => {
  const backgrounds = (json: unknown): string[] => {
    const out: string[] = [];
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      const n = node as { props?: { style?: unknown }; children?: unknown[] };
      const bg = (StyleSheet.flatten(n.props?.style as never) as { backgroundColor?: string } | undefined)?.backgroundColor;
      if (bg) out.push(bg);
      (n.children ?? []).forEach(walk);
    };
    (Array.isArray(json) ? json : [json]).forEach(walk);
    return out;
  };

  it('the done and active strip bars are colors.primary', () => {
    const view = render(
      <StageStepper
        steps={[
          { key: 's1', label: '1. Stage 1', state: 'done' },
          { key: 's2', label: '2. Stage 2', state: 'active' },
          { key: 's3', label: '3. Delivery Outcome', state: 'pending' },
        ]}
      />,
    );
    const bgs = backgrounds(view.toJSON());
    expect(bgs.filter((c) => c === colors.primary)).toHaveLength(2);
    expect(bgs).toContain(colors.borderFigma);
  });

  it('the View LCG and Postpartum Report labels are colors.primary', () => {
    render(<HeaderShortcutChips onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()} />);
    for (const label of ['timeline.viewLcg', 'timeline.postpartumReport']) {
      const color = (StyleSheet.flatten(screen.getByText(label).props.style) as { color?: string }).color;
      expect(color).toBe(colors.primary);
    }
  });
});
