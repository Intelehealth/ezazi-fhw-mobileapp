import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { BrandAppBar } from '../BrandAppBar';

describe('BrandAppBar', () => {
  it('renders a static menu icon when no menu handler is given', () => {
    render(<BrandAppBar />);

    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull();
  });

  it('calls onMenuPress when the menu is tapped', () => {
    const onMenuPress = jest.fn();
    render(<BrandAppBar onMenuPress={onMenuPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    expect(onMenuPress).toHaveBeenCalledTimes(1);
  });
});
