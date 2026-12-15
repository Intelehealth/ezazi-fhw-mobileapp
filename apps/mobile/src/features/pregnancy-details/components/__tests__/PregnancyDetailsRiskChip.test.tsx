import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { UnreadIcon } from '../icons/UnreadIcon';
import { PregnancyDetailsRiskChip } from '../PregnancyDetailsRiskChip';

const onPress = jest.fn();

describe('PregnancyDetailsRiskChip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows "+" and offers to add the factor while unselected', () => {
    render(<PregnancyDetailsRiskChip label="Anaemia" selected={false} onPress={onPress} />);

    expect(screen.getByText('+')).toBeTruthy();
    expect(screen.getByText('Anaemia')).toBeTruthy();
    expect(screen.UNSAFE_queryByType(UnreadIcon)).toBeNull();
    expect(screen.getByRole('button', { name: 'Add Anaemia' })).toBeTruthy();
  });

  it('shows a white tick on the primary fill and offers to remove it while selected', () => {
    render(<PregnancyDetailsRiskChip label="Anaemia" selected onPress={onPress} />);

    const chip = screen.getByRole('button', { name: 'Remove Anaemia' });
    expect(StyleSheet.flatten(chip.props.style).backgroundColor).toBe(colors.primary);
    expect(screen.UNSAFE_getByType(UnreadIcon).props.color).toBe(colors.white);
    expect(screen.queryByText('+')).toBeNull();
    expect(chip.props.accessibilityState.selected).toBe(true);
  });

  it('calls onPress when tapped', () => {
    render(<PregnancyDetailsRiskChip label="Anaemia" selected={false} onPress={onPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Add Anaemia' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
