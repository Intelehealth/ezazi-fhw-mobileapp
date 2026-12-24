import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@/core/config/theme';
import { StatCard, type StatCardVariant } from '../StatCard';

const LABEL = 'Patients in care';

function renderCard(overrides: Partial<React.ComponentProps<typeof StatCard>> = {}) {
  const props = {
    variant: 'care' as StatCardVariant,
    label: LABEL,
    value: 18,
    onPress: jest.fn(),
    testID: 'stat-card',
    ...overrides,
  };
  render(<StatCard {...props} />);
  return props;
}

describe('StatCard', () => {
  it('draws the label and the number', () => {
    renderCard();

    expect(screen.getByText(LABEL)).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
  });

  it('calls onPress once when the card is tapped', () => {
    const { onPress } = renderCard();

    fireEvent.press(screen.getByTestId('stat-card'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports disabled when it has no handler', () => {
    renderCard({ onPress: undefined });

    expect(screen.getByTestId('stat-card').props.accessibilityState.disabled).toBe(true);
  });

  it.each([
    ['care' as StatCardVariant, colors.statCareBg],
    ['pending' as StatCardVariant, colors.statPendingBg],
    ['completed' as StatCardVariant, colors.statCompletedBg],
  ])('paints the %s card in its own tint', (variant, background) => {
    renderCard({ variant });

    const style = StyleSheet.flatten(screen.getByTestId('stat-card').props.style) as {
      backgroundColor?: string;
    };
    expect(style.backgroundColor).toBe(background);
  });

  it('draws the label in DM Sans Regular', () => {
    renderCard();

    const style = StyleSheet.flatten(screen.getByText(LABEL).props.style) as {
      fontFamily?: string;
    };
    expect(style.fontFamily).toBe('DMSans_400Regular');
  });
});
