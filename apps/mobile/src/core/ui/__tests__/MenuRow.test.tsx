import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/core/config/theme';
import { MenuRow } from '../MenuRow';

const TITLE = 'End Shift';
const DESCRIPTION = 'Complete your current shift';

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

  it('paints a normal row title in the Gray/900 title colour', () => {
    renderRow();

    const style = StyleSheet.flatten(screen.getByText(TITLE).props.style) as { color?: string };
    expect(style.color).toBe(colors.menuTitle);
  });
});
