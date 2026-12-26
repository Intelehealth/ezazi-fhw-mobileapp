import '@/core/i18n';
import { ActivityIndicator, Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { colors, dimens } from '@/core/config/theme';

import { ProgressDialog } from '../ProgressDialog';

const MESSAGE = 'Syncing App..';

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

/** The spinner the user cannot close: no buttons, and Back does nothing. */
describe('ProgressDialog', () => {
  it('renders nothing while it is not visible', () => {
    render(<ProgressDialog visible={false} message={MESSAGE} />);

    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('shows the message and a spinner', () => {
    render(<ProgressDialog visible message={MESSAGE} testID="progress" />);

    expect(screen.getByText(MESSAGE)).toBeTruthy();
    expect(screen.UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('draws the spinner in the brand colour', () => {
    render(<ProgressDialog visible message={MESSAGE} />);

    expect(screen.UNSAFE_getByType(ActivityIndicator).props.color).toBe(colors.primary);
  });

  it('reads the message out when it shows', () => {
    render(<ProgressDialog visible message={MESSAGE} />);

    expect(screen.getByText(MESSAGE).props.accessibilityLiveRegion).toBe('polite');
  });

  // The phone token, and on an 800 dp tablet scale(300): 300 × 800 / 600.
  it.each([
    [360, dimens.confirmDialogMaxWidth],
    [800, Math.round((300 * 800) / 600)],
  ])('keeps the card at ConfirmDialog\'s width at %i wide', (width, maxWidth) => {
    setWidth(width);
    render(<ProgressDialog visible message={MESSAGE} testID="progress" />);

    expect(StyleSheet.flatten(screen.getByTestId('progress').props.style).maxWidth).toBe(maxWidth);
  });

  it('has no button', () => {
    render(<ProgressDialog visible message={MESSAGE} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('stays open on the back button', () => {
    render(<ProgressDialog visible message={MESSAGE} />);

    // Back must never reach a caller: the dialog passes a do-nothing handler, and
    // that is what this checks.
    const onRequestClose = screen.UNSAFE_getByType(Modal).props.onRequestClose as () => void;
    expect(onRequestClose).toEqual(expect.any(Function));

    expect(() => onRequestClose()).not.toThrow();

    expect(screen.getByText(MESSAGE)).toBeTruthy();
  });
});
