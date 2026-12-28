import '@/core/i18n';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import * as SafeAreaContext from 'react-native-safe-area-context';
import { dimens } from '@/core/config/theme';
import { syncNow } from '@/core/session/manualSync';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { TransferPatientsScreen } from '../TransferPatientsScreen';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

// The reads and the keyboard have their own tests; fixed here.
const mockNurses = jest.fn();
jest.mock('../../stores/useTransferNurses', () => ({ useTransferNurses: () => mockNurses() }));
const mockPickedPatients = jest.fn();
jest.mock('../../stores/usePatientsByVisit', () => ({
  usePatientsByVisit: (visitUuids: string[]) => mockPickedPatients(visitUuids),
}));
const mockKeyboardShown = jest.fn();
jest.mock('../../stores/useKeyboardShown', () => ({ useKeyboardShown: () => mockKeyboardShown() }));
jest.mock('@/core/session/manualSync', () => ({ syncNow: jest.fn() }));

// jest.setup.js mocks safe-area-context, so this is already a jest.fn: spyOn would
// save no restore step. Keep its own implementation to put back after each test.
const insetsMock = SafeAreaContext.useSafeAreaInsets as jest.Mock;
const defaultInsets = insetsMock.getMockImplementation();

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

const NURSES = [
  { id: 'provider-asha', name: 'Asha Thapa', userUuid: 'user-asha' },
  { id: 'provider-sunita', name: 'Sunita Rai', userUuid: 'user-sunita' },
];
const PICKED = [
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
  const route = { params: { visitUuids: ['visit-1', 'visit-2'] } } as never;
  return render(<TransferPatientsScreen navigation={navigation} route={route} />);
}

const isChecked = (testID: string): boolean =>
  screen.getByTestId(testID).props.accessibilityState.checked;

const listPaddingBottom = () =>
  (
    StyleSheet.flatten(screen.getByTestId('shift-nurse-list').props.contentContainerStyle) as {
      paddingBottom?: number;
    }
  ).paddingBottom;

beforeEach(() => {
  jest.clearAllMocks();
  mockNurses.mockReturnValue(NURSES);
  mockPickedPatients.mockReturnValue(PICKED);
  mockKeyboardShown.mockReturnValue(false);
  setWindow(360, 640);
});

afterEach(() => {
  insetsMock.mockImplementation(defaultInsets);
});

describe('TransferPatientsScreen', () => {
  it('shows the title, the line and the nurses by name only, with no Continue bar and no chip', () => {
    renderScreen();

    expect(screen.getByText('Transfer Patients To')).toBeTruthy();
    expect(
      screen.getByText(
        'Select the Health Worker who will take responsibility for the selected patients.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Asha Thapa')).toBeTruthy();
    expect(screen.getByText('Sunita Rai')).toBeTruthy();
    // Role and unit wait on Arpan's decision; never the raw role.
    expect(screen.queryByText(/Organizational|Staff Nurse|Maternity/)).toBeNull();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
    expect(screen.queryByTestId('shift-selected-chip')).toBeNull();
  });

  it('reads the picked visits named in the route', () => {
    renderScreen();

    expect(mockPickedPatients).toHaveBeenCalledWith(['visit-1', 'visit-2']);
  });

  it('picks a nurse on a tap and shows the Continue bar', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));

    expect(isChecked('shift-nurse-provider-asha')).toBe(true);
    expect(screen.getByTestId('shift-continue-bar')).toBeTruthy();
  });

  it('moves the pick when another nurse is tapped: only one is ever picked', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));
    fireEvent.press(screen.getByTestId('shift-nurse-provider-sunita'));

    expect(isChecked('shift-nurse-provider-sunita')).toBe(true);
    expect(isChecked('shift-nurse-provider-asha')).toBe(false);
  });

  it('clears the pick when the picked nurse is tapped again, and hides the Continue bar', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));
    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));

    expect(isChecked('shift-nurse-provider-asha')).toBe(false);
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('filters the nurses by name as the nurse types, and keeps a pick it hides', () => {
    renderScreen();
    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));

    fireEvent.changeText(screen.getByTestId('shift-search-input'), 'sun');

    expect(screen.queryByTestId('shift-nurse-provider-asha')).toBeNull();
    expect(screen.getByTestId('shift-nurse-provider-sunita')).toBeTruthy();
    expect(screen.getByTestId('shift-continue-bar')).toBeTruthy();
  });

  it('opens the Confirm dialog with the picked nurse and the picked patients on Continue', () => {
    renderScreen();
    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));
    expect(screen.queryByText('Confirm Patient Handover')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText('Confirm Patient Handover')).toBeTruthy();
    expect(within(screen.getByTestId('handover-nurse')).getByText('Asha Thapa')).toBeTruthy();
    expect(within(screen.getByTestId('handover-patients')).getByText('Priya Jadhav')).toBeTruthy();
    expect(within(screen.getByTestId('handover-patients')).getByText('Maya Gurung')).toBeTruthy();
  });

  it('shows the picked nurse in the Confirm dialog when the pick is not the first nurse', () => {
    renderScreen();
    fireEvent.press(screen.getByTestId('shift-nurse-provider-sunita'));

    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    expect(within(screen.getByTestId('handover-nurse')).getByText('Sunita Rai')).toBeTruthy();
    expect(within(screen.getByTestId('handover-nurse')).queryByText('Asha Thapa')).toBeNull();
  });

  // The handover waits on the web side (Arpan, 2026-12-28): nothing may pretend it happened.
  it('greys out Confirm Handover, and a tap on it does nothing', () => {
    renderScreen();
    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    const confirm = screen.getByTestId('handover-confirm-dialog-confirm');
    expect(confirm.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));

    fireEvent.press(confirm);

    expect(screen.getByText('Confirm Patient Handover')).toBeTruthy();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('closes the Confirm dialog on Go Back, keeping the pick', () => {
    renderScreen();
    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

    fireEvent.press(screen.getByTestId('handover-confirm-dialog-cancel'));

    expect(screen.queryByText('Confirm Patient Handover')).toBeNull();
    expect(isChecked('shift-nurse-provider-asha')).toBe(true);
  });

  it('runs a sync from the sync icon', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-sync'));

    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('has a search field with no placeholder', () => {
    renderScreen();

    expect(screen.getByTestId('shift-search-input').props.placeholder).toBeUndefined();
  });

  it('names the search field for a screen reader', () => {
    renderScreen();

    expect(screen.getByTestId('shift-search-input').props.accessibilityLabel).toBe(
      'Search health workers',
    );
  });

  // The first tap on a card must work while the keyboard is open.
  it('lets a card take the first tap while the keyboard is open', () => {
    renderScreen();

    expect(screen.getByTestId('shift-nurse-list').props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('goes back once when the back button is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-back'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('pads its top by the status bar plus the header gap on a 360 dp phone', () => {
    insetsMock.mockReturnValue({ top: 24, bottom: 0, left: 0, right: 0 });
    renderScreen();

    const style = StyleSheet.flatten(
      screen.getByTestId('transfer-patients-screen').props.style,
    ) as {
      paddingTop?: number;
    };
    expect(style.paddingTop).toBe(24 + dimens.shiftHeaderTop.phone);
  });

  it('pads the end of the list by the bottom safe area only while there is no Continue bar', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    renderScreen();

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone + 24);

    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone);
  });

  it('hides the Continue bar while the keyboard is open', () => {
    mockKeyboardShown.mockReturnValue(true);
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));

    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  // The keyboard covers the navigation bar: no white strip above it.
  it('drops the bottom safe area from the list while the keyboard is open', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    mockKeyboardShown.mockReturnValue(true);
    renderScreen();

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone);
  });

  // Edge-to-edge: the window does not shrink for the keyboard, so these must sit in the keyboard-safe body.
  it('keeps the list and the Continue bar inside the keyboard-safe body', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-provider-asha'));

    const body = within(screen.UNSAFE_getByType(KeyboardSafeView));
    expect(body.getByTestId('shift-continue-bar')).toBeTruthy();
    expect(body.getByTestId('shift-nurse-list')).toBeTruthy();
  });
});
