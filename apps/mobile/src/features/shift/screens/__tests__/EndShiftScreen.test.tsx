import '@/core/i18n';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import * as SafeAreaContext from 'react-native-safe-area-context';
import { dimens } from '@/core/config/theme';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { EndShiftScreen } from '../EndShiftScreen';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

// jest.setup.js mocks safe-area-context, so this is already a jest.fn: spyOn would
// save no restore step. Keep its own implementation to put back after each test.
const insetsMock = SafeAreaContext.useSafeAreaInsets as jest.Mock;
const defaultInsets = insetsMock.getMockImplementation();

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

const setWindow = (width: number, height: number) =>
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale: 1,
  });

function renderScreen() {
  const navigation = { goBack: mockGoBack, navigate: mockNavigate } as never;
  const route = { params: undefined } as never;
  return render(<EndShiftScreen navigation={navigation} route={route} />);
}

type Spacing = {
  paddingTop?: number;
  paddingBottom?: number;
  paddingHorizontal?: number;
  width?: number;
  height?: number;
};

const styleOf = (testID: string): Spacing =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style) as Spacing;

beforeEach(() => {
  mockGoBack.mockClear();
  mockNavigate.mockClear();
  setWindow(360, 640);
});

afterEach(() => {
  insetsMock.mockImplementation(defaultInsets);
});

describe('EndShiftScreen', () => {
  it('shows the title, the sample patients, the count and 0 selected, and no Continue bar', () => {
    renderScreen();

    expect(screen.getByText('End Shift')).toBeTruthy();
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('Maya Gurung')).toBeTruthy();
    expect(screen.getByText('2 active patients')).toBeTruthy();
    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('picks a patient on a tap: 1 selected, the card checked, and the Continue bar shown', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));

    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(screen.getByTestId('shift-patient-sample-1').props.accessibilityState).toEqual({
      checked: true,
    });
    expect(screen.getByTestId('shift-continue-bar')).toBeTruthy();
  });

  it('unpicks the patient on a second tap and hides the Continue bar', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));
    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));

    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('picks more than one patient', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));
    fireEvent.press(screen.getByTestId('shift-patient-sample-2'));

    expect(screen.getByText('2 selected')).toBeTruthy();
  });

  it('opens Transfer Patients To when Continue is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(mockNavigate).toHaveBeenCalledWith('TransferPatients');
  });

  it('has a search field with no placeholder, no autocorrect and a search return key', () => {
    renderScreen();

    const input = screen.getByTestId('shift-search-input');

    expect(input.props.placeholder).toBeUndefined();
    expect(input.props.autoCorrect).toBe(false);
    expect(input.props.returnKeyType).toBe('search');
  });

  it('names the search field for a screen reader', () => {
    renderScreen();

    expect(screen.getByTestId('shift-search-input').props.accessibilityLabel).toBe('Search patients');
  });

  it('caps how far the phone font size can grow the search text', () => {
    renderScreen();

    expect(screen.getByTestId('shift-search-input').props.maxFontSizeMultiplier).toBe(1.3);
  });

  // The first tap on a card must work while the keyboard is open.
  it('lets a card take the first tap while the keyboard is open', () => {
    renderScreen();

    expect(screen.getByTestId('shift-patient-list').props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('goes back once when the back button is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-back'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('pads its top by the status bar plus the header gap on a 360 dp phone', () => {
    insetsMock.mockReturnValue({ top: 24, bottom: 0, left: 0, right: 0 });
    renderScreen();

    expect(styleOf('end-shift-screen').paddingTop).toBe(24 + dimens.shiftHeaderTop.phone);
  });

  it('pads the Continue bar by the bottom safe area', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));

    expect(styleOf('shift-continue-bar').paddingBottom).toBe(dimens.shiftBarPadY.phone + 24);
  });

  it('pads the end of the list by the bottom safe area only while there is no Continue bar', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    renderScreen();

    const listPaddingBottom = () =>
      (StyleSheet.flatten(screen.getByTestId('shift-patient-list').props.contentContainerStyle) as Spacing)
        .paddingBottom;

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone + 24);

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone);
  });

  it('matches the Figma frame on an 800 dp tablet: 40 side padding and a 52 back button', () => {
    setWindow(800, 1280);
    renderScreen();

    expect(styleOf('end-shift-top').paddingHorizontal).toBe(40);
    expect(styleOf('shift-back').width).toBe(52);
    expect(styleOf('shift-back').height).toBe(52);
  });

  it('leaves at least 312 dp for the content on a 360 dp phone', () => {
    renderScreen();

    const padX = styleOf('end-shift-top').paddingHorizontal ?? 0;
    expect(360 - 2 * padX).toBeGreaterThanOrEqual(312);
  });

  // Edge-to-edge: the window does not shrink for the keyboard, so these must sit in the keyboard-safe body.
  it('keeps the list and the Continue bar inside the keyboard-safe body', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-sample-1'));

    const body = within(screen.UNSAFE_getByType(KeyboardSafeView));
    expect(body.getByTestId('shift-continue-bar')).toBeTruthy();
    expect(body.getByTestId('shift-patient-list')).toBeTruthy();
  });
});
