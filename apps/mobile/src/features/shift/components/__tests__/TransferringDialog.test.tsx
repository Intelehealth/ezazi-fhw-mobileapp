import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { TransferringDialog } from '../TransferringDialog';
import { AppIcon } from '@/core/ui/icons';

// The real window by default, so the tests that set no size see the jest window as before.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

const setWidth = (width: number) =>
  windowMock.mockReturnValue({ width, height: 640, scale: 2, fontScale: 1 });

const fill = () => StyleSheet.flatten(screen.getByTestId('transfer-bar-fill').props.style);
const track = () => StyleSheet.flatten(screen.getByTestId('transfer-bar').props.style);

describe('TransferringDialog', () => {
  it('shows the title and the message, and no button', () => {
    render(<TransferringDialog visible progress={0.32} />);

    expect(screen.getByText('Transferring Patients')).toBeTruthy();
    expect(
      screen.getByText('Please wait while the selected patients are transferred.'),
    ).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('fills the bar to the progress, and tells the screen reader', () => {
    render(<TransferringDialog visible progress={0.32} />);

    expect(fill().width).toBe('32%');
    const bar = screen.getByTestId('transfer-bar');
    expect(bar.props.accessibilityRole).toBe('progressbar');
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 32 });
  });

  it('keeps the progress between 0 and 1', () => {
    const { rerender } = render(<TransferringDialog visible progress={1.5} />);
    expect(fill().width).toBe('100%');

    rerender(<TransferringDialog visible progress={-1} />);
    expect(fill().width).toBe('0%');
  });

  // Figma's fill is a rounded bar, not square at its leading end.
  it('rounds the fill as much as the track', () => {
    render(<TransferringDialog visible progress={0.5} />);

    expect(fill().borderRadius).toBe(track().borderRadius);
  });

  it('uses the phone bar height at 360 wide', () => {
    setWidth(360);
    render(<TransferringDialog visible progress={0.5} />);

    expect(track().height).toBe(dimens.transferBarHeight.phone);
  });

  it('fills the bar in the brand colour', () => {
    render(<TransferringDialog visible progress={0.5} />);

    expect(fill().backgroundColor).toBe(colors.primary);
  });

  it('renders nothing while hidden', () => {
    render(<TransferringDialog visible={false} progress={0.5} />);

    expect(screen.queryByText('Transferring Patients')).toBeNull();
    expect(screen.queryByTestId('transfer-bar')).toBeNull();
  });

  it('a ✕ only when a close handler is given', () => {
    const { rerender } = render(<TransferringDialog visible progress={0.5} />);
    expect(screen.queryByLabelText('Close dialog')).toBeNull();

    const onClose = jest.fn();
    rerender(<TransferringDialog visible progress={0.5} onClose={onClose} />);
    fireEvent.press(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the info tone: the purple refresh icon', () => {
    render(<TransferringDialog visible progress={0.5} />);

    const icon = screen.UNSAFE_getAllByType(AppIcon).find((node) => node.props.name === 'refresh');
    expect(icon?.props.color).toBe(colors.dialogInfoIcon);
  });
});
