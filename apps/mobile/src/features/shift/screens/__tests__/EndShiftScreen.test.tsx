import '@/core/i18n';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import * as SafeAreaContext from 'react-native-safe-area-context';
import { dimens } from '@/core/config/theme';
import { syncNow } from '@/core/session/manualSync';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { EndShiftScreen } from '../EndShiftScreen';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

// The reads and the keyboard have their own tests; fixed here.
const mockHeldPatients = jest.fn();
jest.mock('../../stores/useHeldPatients', () => ({ useHeldPatients: () => mockHeldPatients() }));
const mockKeyboardShown = jest.fn();
jest.mock('../../stores/useKeyboardShown', () => ({ useKeyboardShown: () => mockKeyboardShown() }));
jest.mock('@/core/session/manualSync', () => ({ syncNow: jest.fn() }));

// jest.setup.js mocks safe-area-context, so this is already a jest.fn: spyOn would
// save no restore step. Keep its own implementation to put back after each test.
const insetsMock = SafeAreaContext.useSafeAreaInsets as jest.Mock;
const defaultInsets = insetsMock.getMockImplementation();

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

const PATIENTS = [
  { id: 'visit-1', name: 'Priya Jadhav', openmrsId: 'ID-1002AB-7' },
  { id: 'visit-2', name: 'Maya Gurung', openmrsId: 'ID-1003CD-8' },
];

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

const listPaddingBottom = () =>
  (
    StyleSheet.flatten(
      screen.getByTestId('shift-patient-list').props.contentContainerStyle,
    ) as Spacing
  ).paddingBottom;

const cardIds = () =>
  screen.getAllByTestId(/^shift-patient-visit-/).map((card) => card.props.testID as string);

beforeEach(() => {
  jest.clearAllMocks();
  mockHeldPatients.mockReturnValue(PATIENTS);
  mockKeyboardShown.mockReturnValue(false);
  setWindow(360, 640);
});

afterEach(() => {
  insetsMock.mockImplementation(defaultInsets);
});

describe('EndShiftScreen', () => {
  it('shows the title, the visits this nurse holds, the count and 0 selected, and no Continue bar', () => {
    renderScreen();

    expect(screen.getByText('End Shift')).toBeTruthy();
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('ID-1002AB-7')).toBeTruthy();
    expect(screen.getByText('Maya Gurung')).toBeTruthy();
    expect(screen.getByText('2 active patients')).toBeTruthy();
    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('shows the End Shift subtitle', () => {
    renderScreen();

    expect(screen.getByText(/^Select the active patients you want to hand over/)).toBeTruthy();
  });

  // Plan D6: the stage waits on the labour module's ready read.
  it('draws no stage line', () => {
    renderScreen();

    expect(screen.queryByText(/Stage/)).toBeNull();
  });

  it('shows no cards and 0 patients while the read has not answered', () => {
    mockHeldPatients.mockReturnValue(null);
    renderScreen();

    expect(screen.queryAllByTestId(/^shift-patient-visit-/)).toHaveLength(0);
    expect(screen.getByText('0 active patients')).toBeTruthy();
  });

  it('says "1 active patient" for one held visit', () => {
    mockHeldPatients.mockReturnValue([PATIENTS[0]]);
    renderScreen();

    expect(screen.getByText('1 active patient')).toBeTruthy();
  });

  it('picks a patient on a tap: 1 selected, the card checked, and the Continue bar shown', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));

    expect(screen.getByText('1 selected')).toBeTruthy();
    expect(screen.getByTestId('shift-patient-visit-1').props.accessibilityState).toEqual({
      checked: true,
    });
    expect(screen.getByTestId('shift-continue-bar')).toBeTruthy();
  });

  it('unpicks the patient on a second tap and hides the Continue bar', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));
    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));

    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('picks more than one patient', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));
    fireEvent.press(screen.getByTestId('shift-patient-visit-2'));

    expect(screen.getByText('2 selected')).toBeTruthy();
  });

  it('opens Transfer Patients To with the picked visits when Continue is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-visit-2'));
    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('TransferPatients', {
      visitUuids: ['visit-2', 'visit-1'],
    });
  });

  it('filters the cards by name or ID as the nurse types', () => {
    renderScreen();

    fireEvent.changeText(screen.getByTestId('shift-search-input'), 'maya');
    expect(cardIds()).toEqual(['shift-patient-visit-2']);

    fireEvent.changeText(screen.getByTestId('shift-search-input'), 'id-1002');
    expect(cardIds()).toEqual(['shift-patient-visit-1']);

    fireEvent.changeText(screen.getByTestId('shift-search-input'), '');
    expect(cardIds()).toEqual(['shift-patient-visit-1', 'shift-patient-visit-2']);
  });

  // As the legacy's End Shift search: the bed is searched, though the card does not show it.
  it('finds a patient by bed number', () => {
    mockHeldPatients.mockReturnValue([PATIENTS[0], { ...PATIENTS[1], bed: '12' }]);
    renderScreen();

    fireEvent.changeText(screen.getByTestId('shift-search-input'), '12');

    expect(cardIds()).toEqual(['shift-patient-visit-2']);
    expect(screen.queryByText('12')).toBeNull();
  });

  // The count is every held visit; a search only hides cards.
  it('keeps the count at every held visit while a search hides cards', () => {
    renderScreen();

    fireEvent.changeText(screen.getByTestId('shift-search-input'), 'maya');

    expect(cardIds()).toEqual(['shift-patient-visit-2']);
    expect(screen.getByText('2 active patients')).toBeTruthy();
  });

  it('keeps a pick that the search hides', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));
    fireEvent.changeText(screen.getByTestId('shift-search-input'), 'maya');

    expect(screen.getByText('1 selected')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(mockNavigate).toHaveBeenCalledWith('TransferPatients', { visitUuids: ['visit-1'] });
  });

  // A sync can hand a visit to another nurse while this screen is open.
  it('drops a pick whose visit this nurse no longer holds', () => {
    const { rerender } = renderScreen();
    fireEvent.press(screen.getByTestId('shift-patient-visit-2'));

    mockHeldPatients.mockReturnValue([PATIENTS[0]]);
    const navigation = { goBack: mockGoBack, navigate: mockNavigate } as never;
    rerender(<EndShiftScreen navigation={navigation} route={{ params: undefined } as never} />);

    expect(screen.getByText('0 selected')).toBeTruthy();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('leaves a visit no longer held out of what Continue sends', () => {
    const { rerender } = renderScreen();
    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));
    fireEvent.press(screen.getByTestId('shift-patient-visit-2'));

    mockHeldPatients.mockReturnValue([PATIENTS[0]]);
    const navigation = { goBack: mockGoBack, navigate: mockNavigate } as never;
    rerender(<EndShiftScreen navigation={navigation} route={{ params: undefined } as never} />);
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(mockNavigate).toHaveBeenCalledWith('TransferPatients', { visitUuids: ['visit-1'] });
  });

  it('runs a sync from the sync icon', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-sync'));

    expect(syncNow).toHaveBeenCalledTimes(1);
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

    expect(screen.getByTestId('shift-search-input').props.accessibilityLabel).toBe(
      'Search patients',
    );
  });

  it('caps how far the phone font size can grow the search text', () => {
    renderScreen();

    expect(screen.getByTestId('shift-search-input').props.maxFontSizeMultiplier).toBe(1.3);
  });

  // The first tap on a card must work while the keyboard is open.
  it('lets a card take the first tap while the keyboard is open', () => {
    renderScreen();

    expect(screen.getByTestId('shift-patient-list').props.keyboardShouldPersistTaps).toBe(
      'handled',
    );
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

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));

    expect(styleOf('shift-continue-bar').paddingBottom).toBe(dimens.shiftBarPadY.phone + 24);
  });

  it('pads the end of the list by the bottom safe area only while there is no Continue bar', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    renderScreen();

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone + 24);

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone);
  });

  // On a 360 x 640 phone the keyboard leaves the list no room once the bar shows (full audit 2).
  it('hides the Continue bar while the keyboard is open, and brings it back when it closes', () => {
    mockKeyboardShown.mockReturnValue(true);
    const { rerender } = renderScreen();
    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));

    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();

    mockKeyboardShown.mockReturnValue(false);
    const navigation = { goBack: mockGoBack, navigate: mockNavigate } as never;
    rerender(<EndShiftScreen navigation={navigation} route={{ params: undefined } as never} />);

    expect(screen.getByTestId('shift-continue-bar')).toBeTruthy();
  });

  // The keyboard covers the navigation bar: no white strip above it.
  it('drops the bottom safe area from the list while the keyboard is open', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    mockKeyboardShown.mockReturnValue(true);
    renderScreen();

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

    fireEvent.press(screen.getByTestId('shift-patient-visit-1'));

    const body = within(screen.UNSAFE_getByType(KeyboardSafeView));
    expect(body.getByTestId('shift-continue-bar')).toBeTruthy();
    expect(body.getByTestId('shift-patient-list')).toBeTruthy();
  });
});
