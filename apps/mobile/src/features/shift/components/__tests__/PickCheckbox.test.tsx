import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { colors } from '@/core/config/theme';
import { PickCheckbox } from '../PickCheckbox';
import { AppIcon } from '@/core/ui/icons';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

beforeEach(() => {
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width: 360,
    height: 640,
    scale: 2,
    fontScale: 1,
  });
});

describe('PickCheckbox', () => {
  it('draws an empty box with the checkbox border colour when unchecked', () => {
    render(<PickCheckbox checked={false} />);

    const box = screen.getByTestId('pick-checkbox-empty');
    expect((StyleSheet.flatten(box.props.style) as { borderColor?: unknown }).borderColor).toBe(
      colors.checkboxBorder,
    );
    expect(screen.queryByTestId('pick-checkbox-checked')).toBeNull();
  });

  it('draws the ticked box and no empty box when checked', () => {
    render(<PickCheckbox checked />);

    expect(screen.getByTestId('pick-checkbox-checked')).toBeTruthy();
    expect(screen.queryByTestId('pick-checkbox-empty')).toBeNull();
  });

  // White on the white card, a pick would not show.
  it('draws the ticked box in the brand colour', () => {
    render(<PickCheckbox checked />);

    expect(screen.UNSAFE_getByType(AppIcon).props.color).toBe(colors.primary);
  });
});
