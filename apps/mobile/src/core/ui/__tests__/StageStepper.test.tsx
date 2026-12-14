import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';

import { colors } from '@/core/config/theme';

import { StageStepper, type StageStep } from '../StageStepper';

const steps: StageStep[] = [
  { key: 'a', label: '1. First', state: 'done' },
  { key: 'b', label: '2. Second', state: 'active' },
  { key: 'c', label: '3. Third', state: 'pending' },
];

const barColours = (): string[] => {
  const row = screen.toJSON() as ReactTestRendererJSON;
  return (row.children as ReactTestRendererJSON[]).map((segment) => {
    const [bar] = segment.children as ReactTestRendererJSON[];
    return StyleSheet.flatten(bar?.props.style).backgroundColor as string;
  });
};

describe('StageStepper', () => {
  it('draws every label as given', () => {
    render(<StageStepper steps={steps} />);
    for (const step of steps) expect(screen.getByText(step.label)).toBeTruthy();
  });

  it('fills the done and active bars and leaves the pending one empty', () => {
    render(<StageStepper steps={steps} />);
    expect(barColours()).toEqual([colors.primary, colors.primary, colors.borderFigma]);
  });

  it('puts only the active label in bold', () => {
    render(<StageStepper steps={steps} />);
    expect(StyleSheet.flatten(screen.getByText('2. Second').props.style)).toMatchObject({ color: colors.primaryTextFigma, fontFamily: 'Lato_700Bold' });
    expect(StyleSheet.flatten(screen.getByText('1. First').props.style)).toMatchObject({ color: colors.secondaryTextFigma, fontFamily: 'Lato_400Regular' });
    expect(StyleSheet.flatten(screen.getByText('3. Third').props.style)).toMatchObject({ color: colors.secondaryTextFigma });
  });
});
