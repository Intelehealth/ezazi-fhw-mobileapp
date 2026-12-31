import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { MenuRow } from '../MenuRow';

const TITLE = 'End Shift';
const DESCRIPTION = 'Complete your current shift';

const colourOf = (text: string): unknown =>
  (StyleSheet.flatten(screen.getByText(text).props.style) as { color?: unknown }).color;

/** The colour of the row's own icon, found by its name (the chevron is the other AppIcon). */
const iconColour = (name: string): unknown => {
  const found = screen.UNSAFE_getAllByType(AppIcon).filter((node) => node.props.name === name);
  if (found.length !== 1) throw new Error(`expected one AppIcon named ${name}`);
  return found[0].props.color;
};

function renderRow(overrides: Partial<React.ComponentProps<typeof MenuRow>> = {}) {
  const props = {
    icon: 'power' as const,
    title: TITLE,
    description: DESCRIPTION,
    onPress: jest.fn(),
    testID: 'menu-row',
    ...overrides,
  };
  render(<MenuRow {...props} />);
  return props;
}

describe('MenuRow', () => {
  it('draws the title and the description', () => {
    renderRow();

    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText(DESCRIPTION)).toBeTruthy();
  });

  it('calls onPress once when the row is tapped', () => {
    const { onPress } = renderRow();

    fireEvent.press(screen.getByTestId('menu-row'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does nothing and reports disabled when disabled', () => {
    const { onPress } = renderRow({ disabled: true });

    fireEvent.press(screen.getByTestId('menu-row'));

    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('menu-row').props.accessibilityState.disabled).toBe(true);
  });

  it('reports disabled when it has no handler', () => {
    renderRow({ onPress: undefined });

    expect(screen.getByTestId('menu-row').props.accessibilityState.disabled).toBe(true);
  });

  it('paints the danger row title in the End Shift red', () => {
    renderRow({ danger: true });

    const style = StyleSheet.flatten(screen.getByText(TITLE).props.style) as { color?: string };
    expect(style.color).toBe(colors.menuDangerAccent);
  });

  it('greys the icon, title and description of a disabled row', () => {
    renderRow({ disabled: true });

    expect(iconColour('power')).toBe(colors.disabledText);
    expect(colourOf(TITLE)).toBe(colors.disabledText);
    expect(colourOf(DESCRIPTION)).toBe(colors.disabledText);
  });

  it('greys a disabled danger row instead of painting it red', () => {
    renderRow({ disabled: true, danger: true });

    expect(iconColour('power')).toBe(colors.disabledText);
    expect(colourOf(TITLE)).toBe(colors.disabledText);
    expect(colourOf(DESCRIPTION)).toBe(colors.disabledText);
  });

  it('names the row by its title for screen readers', () => {
    renderRow();

    expect(screen.getByTestId('menu-row').props.accessibilityLabel).toBe(TITLE);
  });

  it('paints a normal row title in the Gray/900 title colour', () => {
    renderRow();

    const style = StyleSheet.flatten(screen.getByText(TITLE).props.style) as { color?: string };
    expect(style.color).toBe(colors.menuTitle);
  });

  it('is a button, so TalkBack says it can be pressed', () => {
    renderRow();

    expect(screen.getByRole('button', { name: TITLE })).toBeTruthy();
  });

  it('gives the description to a screen reader as the hint', () => {
    renderRow();

    expect(screen.getByTestId('menu-row').props.accessibilityHint).toBe(DESCRIPTION);
  });
});
