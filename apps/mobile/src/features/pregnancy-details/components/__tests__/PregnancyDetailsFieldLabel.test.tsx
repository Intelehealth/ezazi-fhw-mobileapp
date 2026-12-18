import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { PregnancyDetailsFieldLabel } from '../PregnancyDetailsFieldLabel';

describe('PregnancyDetailsFieldLabel', () => {
  it('renders the label with no suffix and no asterisk by default', () => {
    render(<PregnancyDetailsFieldLabel label="Bed number" />);

    expect(screen.getByText('Bed number')).toBeTruthy();
    expect(screen.queryByText(/optional/)).toBeNull();
    expect(screen.queryByText('*')).toBeNull();
  });

  it('adds "(optional)" from the string table when asked', () => {
    render(<PregnancyDetailsFieldLabel label="Bed number" optional />);

    expect(screen.getByText('Bed number (optional)')).toBeTruthy();
  });
});
