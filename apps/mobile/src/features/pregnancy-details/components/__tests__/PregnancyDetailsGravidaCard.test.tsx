import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { PregnancyDetailsGravidaCard } from '../PregnancyDetailsGravidaCard';

const borderOf = () =>
  StyleSheet.flatten(screen.getByTestId('pregnancy-details-gravida-card').props.style).borderColor;

describe('PregnancyDetailsGravidaCard', () => {
  it('shows the title, the caption and the value', () => {
    render(<PregnancyDetailsGravidaCard value="1" />);

    expect(screen.getByText('Gravida')).toBeTruthy();
    expect(
      screen.getByText('Calculated automatically · Parity + abortions + this pregnancy'),
    ).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
  });

  it('shows no error and the plain border by default', () => {
    render(<PregnancyDetailsGravidaCard value="5" />);

    expect(screen.queryByText('Gravida max limit is 20')).toBeNull();
    expect(borderOf()).toBe(colors.borderFigma);
  });

  it('shows the error under the card and turns its border red', () => {
    render(<PregnancyDetailsGravidaCard value="22" error="Gravida max limit is 20" />);

    expect(screen.getByText('Gravida max limit is 20')).toBeTruthy();
    expect(borderOf()).toBe(colors.error);
  });
});
