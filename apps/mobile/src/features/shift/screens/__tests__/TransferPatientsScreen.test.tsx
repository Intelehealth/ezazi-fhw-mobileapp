import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import * as SafeAreaContext from 'react-native-safe-area-context';
import { dimens } from '@/core/config/theme';
import { TransferPatientsScreen } from '../TransferPatientsScreen';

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
  return render(<TransferPatientsScreen navigation={navigation} route={route} />);
}

const isChecked = (testID: string): boolean =>
  screen.getByTestId(testID).props.accessibilityState.checked;

beforeEach(() => {
  mockGoBack.mockClear();
  mockNavigate.mockClear();
  setWindow(360, 640);
});

afterEach(() => {
  insetsMock.mockImplementation(defaultInsets);
});

describe('TransferPatientsScreen', () => {
  it('shows the title, the line and both sample nurses, with no Continue bar and no chip', () => {
    renderScreen();

    expect(screen.getByText('Transfer Patients To')).toBeTruthy();
    expect(
      screen.getByText(
        'Select the Health Worker who will take responsibility for the selected patients.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Asha Thapa')).toBeTruthy();
    expect(screen.getByText('Sunita Rai')).toBeTruthy();
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
    expect(screen.queryByTestId('shift-selected-chip')).toBeNull();
  });

  it('picks a nurse on a tap and shows the Continue bar', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-sample-1'));

    expect(isChecked('shift-nurse-sample-1')).toBe(true);
    expect(screen.getByTestId('shift-continue-bar')).toBeTruthy();
  });

  it('moves the pick when another nurse is tapped: only one is ever picked', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-sample-1'));
    fireEvent.press(screen.getByTestId('shift-nurse-sample-2'));

    expect(isChecked('shift-nurse-sample-2')).toBe(true);
    expect(isChecked('shift-nurse-sample-1')).toBe(false);
  });

  it('clears the pick when the picked nurse is tapped again, and hides the Continue bar', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-nurse-sample-1'));
    fireEvent.press(screen.getByTestId('shift-nurse-sample-2'));
    fireEvent.press(screen.getByTestId('shift-nurse-sample-2'));

    expect(isChecked('shift-nurse-sample-1')).toBe(false);
    expect(isChecked('shift-nurse-sample-2')).toBe(false);
    expect(screen.queryByTestId('shift-continue-bar')).toBeNull();
  });

  it('has a search field with no placeholder', () => {
    renderScreen();

    expect(screen.getByTestId('shift-search-input').props.placeholder).toBeUndefined();
  });

  it('goes back once when the back button is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('shift-back'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('pads the end of the list by the bottom safe area only while there is no Continue bar', () => {
    insetsMock.mockReturnValue({ top: 0, bottom: 24, left: 0, right: 0 });
    renderScreen();

    const listPaddingBottom = () =>
      (
        StyleSheet.flatten(screen.getByTestId('shift-nurse-list').props.contentContainerStyle) as {
          paddingBottom?: number;
        }
      ).paddingBottom;

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone + 24);

    fireEvent.press(screen.getByTestId('shift-nurse-sample-1'));

    expect(listPaddingBottom()).toBe(dimens.shiftRowGap.phone);
  });
});
