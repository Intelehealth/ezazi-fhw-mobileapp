import '@/core/i18n';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { AppIcon } from '@/core/ui/icons';
import { ShiftHeader } from '../ShiftHeader';

const MIN_TOUCH = 48;

// A 360 dp phone, so the sizes below are the `phone` tokens.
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

type Slop = { top: number; bottom: number; left: number; right: number };

/** The reach the node was given; none counts as 0 on every side. */
const slopOf = (node: { props: { hitSlop?: Partial<Slop> } }): Slop => ({
  top: 0,
  bottom: 0,
  left: 0,
  right: 0,
  ...node.props.hitSlop,
});

function renderHeader(onSyncPress?: () => void) {
  const onBack = jest.fn();
  render(
    <ShiftHeader title="End Shift" subtitle="Pick the patients." onBack={onBack} onSyncPress={onSyncPress} />,
  );
  return { onBack };
}

describe('ShiftHeader', () => {
  it('shows the title and the line under it', () => {
    renderHeader();

    expect(screen.getByText('End Shift')).toBeTruthy();
    expect(screen.getByText('Pick the patients.')).toBeTruthy();
  });

  it('names the back button for a screen reader', () => {
    renderHeader();

    expect(screen.getByTestId('shift-back').props.accessibilityLabel).toBe('Go back');
  });

  it('calls onBack once when the back button is pressed', () => {
    const { onBack } = renderHeader();

    fireEvent.press(screen.getByTestId('shift-back'));

    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('gives the back button a touch area of at least 48 dp each way on a 360 dp phone', () => {
    renderHeader();

    const back = screen.getByTestId('shift-back');
    const box = StyleSheet.flatten(back.props.style) as { width: number; height: number };
    const slop = slopOf(back);

    expect(box.height + slop.top + slop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(box.width + slop.left + slop.right).toBeGreaterThanOrEqual(MIN_TOUCH);
  });

  it('draws the sync icon as a picture, not a button, when there is no onSyncPress', () => {
    renderHeader();

    expect(screen.getByTestId('shift-sync-icon')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
  });

  it('makes the sync icon a 48 dp button that calls onSyncPress once', () => {
    const onSyncPress = jest.fn();
    renderHeader(onSyncPress);

    const sync = screen.getByTestId('shift-sync');
    fireEvent.press(sync);
    expect(onSyncPress).toHaveBeenCalledTimes(1);

    const size = within(sync).UNSAFE_getByType(AppIcon).props.size as number;
    const slop = slopOf(sync);

    expect(size + slop.top + slop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(size + slop.left + slop.right).toBeGreaterThanOrEqual(MIN_TOUCH);
  });

  it('calls the sync button Sync now for a screen reader', () => {
    renderHeader(jest.fn());

    expect(screen.getByRole('button', { name: 'Sync now' })).toBeTruthy();
  });

  it('marks the title as a heading for a screen reader', () => {
    renderHeader();

    expect(screen.getByRole('header', { name: 'End Shift' })).toBeTruthy();
  });
});
