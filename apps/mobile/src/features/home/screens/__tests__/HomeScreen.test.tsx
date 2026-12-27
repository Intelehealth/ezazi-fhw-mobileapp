import '@/core/i18n';
import { act, render, screen, fireEvent, within } from '@testing-library/react-native';
import { BackHandler, StyleSheet, useWindowDimensions } from 'react-native';
import * as SafeAreaContext from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { dimens } from '@/core/config/theme';
import { HomeScreen } from '../HomeScreen';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { useHomeStore } from '../../stores/home.store';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('../../stores/home.store', () => ({
  useHomeStore: jest.fn(),
}));

// The real hook needs a navigator. The Back tests run the focus callback themselves.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: jest.fn(),
}));

const mockNavigate = jest.fn();
const mockFocusEffect = useFocusEffect as jest.Mock;

// The bootstrap test swaps `initialise` in the real store; beforeEach puts the real one back before each render.
const realInitialise = useDbBootstrapStore.getState().initialise;

// jest.setup.js mocks safe-area-context, so this is already a jest.fn: spyOn would
// save no restore step. Keep its own implementation to put back after each test.
const insetsMock = SafeAreaContext.useSafeAreaInsets as jest.Mock;
const defaultInsets = insetsMock.getMockImplementation();

function renderScreen() {
  const navigation = { navigate: mockNavigate } as never;
  const route = { params: undefined } as never;
  return render(<HomeScreen navigation={navigation} route={route} />);
}

/**
 * Runs Home's latest focus callback, as React Navigation does when Home comes into view.
 * Returns the blur step: the callback's cleanup.
 */
function focusHome(): () => void {
  const latest = mockFocusEffect.mock.calls[mockFocusEffect.mock.calls.length - 1];
  if (!latest) throw new Error('Home registered no focus callback');
  const effect = latest[0] as () => (() => void) | undefined;
  const run: { cleanup: (() => void) | undefined } = { cleanup: undefined };
  act(() => {
    run.cleanup = effect();
  });
  return () =>
    act(() => {
      run.cleanup?.();
    });
}

const setWindow = (width: number, height: number) =>
  (useWindowDimensions as unknown as jest.Mock).mockReturnValue({
    width,
    height,
    scale: 2,
    fontScale: 1,
  });

/** Every testID in the rendered tree, depth first, kept only when it is in `wanted`. */
const testIdsInOrder = (wanted: readonly string[]): string[] => {
  const ids: string[] = [];
  const walk = (node: ReactTestRendererJSON | ReactTestRendererJSON[] | null) => {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    const id = node.props?.testID as string | undefined;
    if (id && wanted.includes(id)) ids.push(id);
    for (const child of node.children ?? []) if (typeof child !== 'string') walk(child);
  };
  walk(screen.toJSON());
  return ids;
};

type Spacing = {
  paddingHorizontal?: number;
  paddingTop?: number;
  paddingBottom?: number;
  marginTop?: number;
};

const scrollPadding = (): Spacing =>
  StyleSheet.flatten(screen.getByTestId('home-scroll').props.contentContainerStyle) as Spacing;

const marginTopOf = (testID: string): number | undefined =>
  (StyleSheet.flatten(screen.getByTestId(testID).props.style) as Spacing).marginTop;

const BLOCKS = [
  'home-greeting-block',
  'home-search-block',
  'home-stats-block',
  'home-add-patient-block',
  'home-observations-block',
  'home-patients-block',
] as const;

describe('HomeScreen', () => {
  const logout = jest.fn();
  const syncNow = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    // The Figma tablet: tablet tokens come out at exactly the Figma numbers here.
    setWindow(800, 1280);
    useDbBootstrapStore.setState({
      phase: 'ready',
      initialise: realInitialise,
      devVisitUuid: null,
    });
    (useAuthStore as unknown as jest.Mock).mockImplementation(
      (selector: (s: { logout: () => Promise<void>; userUuid: string }) => unknown) =>
        selector({ logout, userUuid: 'provider-1' }),
    );
    (useHomeStore as unknown as jest.Mock).mockImplementation(
      (selector: (s: { syncNow: () => void }) => unknown) => selector({ syncNow }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    insetsMock.mockImplementation(defaultInsets);
  });

  it('draws the blocks in the Figma order, with the old buttons after the patients', () => {
    renderScreen();

    expect(testIdsInOrder(BLOCKS)).toEqual([...BLOCKS]);
    expect(testIdsInOrder(['home-patients-block', 'home-temp-actions'])).toEqual([
      'home-patients-block',
      'home-temp-actions',
    ]);
  });

  it('shows the sample values', () => {
    renderScreen();

    expect(screen.getByText('Good afternoon, Payal')).toBeTruthy();
    expect(screen.getByLabelText('Patients in care, 18')).toBeTruthy();
    expect(screen.getByLabelText('Outcome Pending, 20')).toBeTruthy();
    expect(screen.getByLabelText('Completed Visit, 10')).toBeTruthy();
    expect(screen.getByText('5 Observations due now')).toBeTruthy();
    expect(screen.getByText('3 Patients')).toBeTruthy();
    expect(screen.getByTestId('home-patient-sample-1')).toBeTruthy();
    expect(screen.getByTestId('home-patient-sample-2')).toBeTruthy();
  });

  it('spaces the blocks at the Figma numbers on the 800 dp tablet', () => {
    renderScreen();

    const padding = scrollPadding();
    expect(padding.paddingHorizontal).toBe(40);
    // The greeting line is 8 taller than Figma's 40 (1.2x), so 4 comes off each side.
    expect(padding.paddingTop).toBe(40);
    expect(marginTopOf('home-search-block')).toBe(40);
    expect(marginTopOf('home-stats-block')).toBe(24);
    expect(marginTopOf('home-add-patient-block')).toBe(24);
    expect(marginTopOf('home-observations-block')).toBe(24);
    expect(marginTopOf('home-patients-block')).toBe(40);
  });

  it('keeps the greeting line where Figma centres it on the 800 dp tablet', () => {
    renderScreen();

    const greeting = StyleSheet.flatten(screen.getByText('Good afternoon, Payal').props.style) as {
      lineHeight: number;
    };
    // Figma: 44 above a 40-tall line, 44 below it.
    expect((scrollPadding().paddingTop ?? 0) + greeting.lineHeight / 2).toBe(44 + 40 / 2);
    expect((marginTopOf('home-search-block') ?? 0) + greeting.lineHeight / 2).toBe(44 + 40 / 2);
  });

  describe('phone', () => {
    beforeEach(() => {
      setWindow(360, 640);
    });

    it('uses the phone tokens and keeps 312 dp of content on a 360 dp phone', () => {
      renderScreen();

      const padding = scrollPadding();
      expect(padding.paddingHorizontal).toBe(dimens.homeScreenPadX.phone);
      expect(360 - 2 * (padding.paddingHorizontal ?? 0)).toBeGreaterThanOrEqual(312);
      expect(padding.paddingTop).toBe(dimens.homeGreetingTop.phone);
      expect(marginTopOf('home-search-block')).toBe(dimens.homeGreetingGap.phone);
      expect(marginTopOf('home-patients-block')).toBe(dimens.homePatientsTop.phone);
    });

    it('leaves room under the content for the bar, its (+), the safe area and a gap', () => {
      insetsMock.mockReturnValue({ top: 0, right: 0, bottom: 24, left: 0 });
      renderScreen();

      const overhang =
        (dimens.bottomBarFab.phone + 2 * dimens.bottomBarFabBorder.phone) / 2 -
        dimens.bottomBarFabRise.phone;
      expect(scrollPadding().paddingBottom).toBe(
        dimens.bottomBarHeight.phone + overhang + 24 + dimens.homeSectionGap.phone,
      );
    });
  });

  it('puts the bottom bar outside the scroll content, with Home active', () => {
    renderScreen();

    expect(screen.getByTestId('bottom-bar')).toBeTruthy();
    expect(within(screen.getByTestId('home-scroll')).queryByTestId('bottom-bar-frame')).toBeNull();
    expect(screen.getByTestId('bottom-bar-home').props.accessibilityState.selected).toBe(true);
  });

  // Alerts and Profile have no screen yet, so they get no handler (plan C1.6).
  it('turns on Patients in the bottom bar, and leaves Alerts and Profile greyed out', () => {
    renderScreen();

    expect(screen.getByTestId('bottom-bar-patients').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByTestId('bottom-bar-alerts').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId('bottom-bar-profile').props.accessibilityState.disabled).toBe(true);
  });

  // Home is the active item and gets no handler, so tapping it goes nowhere.
  it('does nothing when the active Home item is tapped', () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('bottom-bar-home'));

    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('shows none of the dev pieces, even with a dev visit in the store', () => {
    useDbBootstrapStore.setState({ phase: 'ready', devVisitUuid: 'dev-visit-1' });
    renderScreen();

    expect(screen.queryByText(/\(dev\)|home\.dev/)).toBeNull();
    expect(screen.queryByText(/Card alarm/)).toBeNull();
  });

  it('still starts the database bootstrap with the provider uuid', () => {
    const mockInitialise = jest.fn().mockResolvedValue(undefined);
    useDbBootstrapStore.setState({ initialise: mockInitialise });
    renderScreen();

    expect(mockInitialise).toHaveBeenCalledWith('provider-1');
  });

  it('asks before logging out, and does not log out on the first tap', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Log-out' }));

    expect(screen.getByText('Are you sure you want to Logout?')).toBeTruthy();
    expect(logout).not.toHaveBeenCalled();
  });

  it('logs out on Yes and closes the question', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Log-out' }));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  it('stays logged in on Cancel and closes the question', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Log-out' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(logout).not.toHaveBeenCalled();
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  it.each(['preparing', 'hydrating'] as const)(
    'keeps Log-out off while the bootstrap is %s',
    (phase) => {
      useDbBootstrapStore.setState({ phase });
      renderScreen();

      const button = screen.getByRole('button', { name: 'Log-out' });
      expect(button.props.accessibilityState.disabled).toBe(true);
      fireEvent.press(button);
      expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
    },
  );

  it('offers Log-out once the bootstrap is ready', () => {
    renderScreen();

    const button = screen.getByRole('button', { name: 'Log-out' });
    expect(button.props.accessibilityState.disabled).toBe(false);
  });

  // Was PrivacyNotice. The consent step is skipped for now (settled
  // 2026-11-23) and registration is entered straight from here, so this
  // assertion is what pins that decision - see the comment on goToAddPatient.
  // Both are named "Add patient", so they are found by testID (plan C1.4, C1.6).
  it.each([
    ['the Add patient banner', 'add-patient-banner'],
    ["the bottom bar's (+)", 'bottom-bar-add'],
  ])('opens patient registration from %s', (_name, testID) => {
    renderScreen();

    fireEvent.press(screen.getByTestId(testID));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('AddPatientPersonal');
  });

  it('has no temporary Add Patient button any more', () => {
    renderScreen();

    expect(
      within(screen.getByTestId('home-temp-actions')).queryByRole('button', {
        name: 'Add Patient',
      }),
    ).toBeNull();
  });

  // Plan C1.1, C1.3 and C1.6: three ways into Search, all on Ongoing Visits.
  it.each([
    ['the search box', 'home-search'],
    ['View all', 'home-view-all'],
    ["the bottom bar's Patients item", 'bottom-bar-patients'],
  ])('opens Search Patient on Ongoing Visits from %s', (_name, testID) => {
    renderScreen();

    fireEvent.press(screen.getByTestId(testID));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('SearchPatient', { tab: 'OngoingVisits' });
  });

  it('has no temporary Search Patients button any more', () => {
    renderScreen();

    expect(
      within(screen.getByTestId('home-temp-actions')).queryByRole('button', {
        name: 'Search Patients',
      }),
    ).toBeNull();
  });

  it('starts a sync when Refresh is pressed', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Refresh' }));

    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  describe('Android Back on Home', () => {
    type BackListener = (event: { type: string; timeStamp: number }) => boolean | null | undefined;
    const back: { listener: BackListener | undefined } = { listener: undefined };
    const removeListener = jest.fn();
    let addListener: jest.SpyInstance;
    let exitApp: jest.SpyInstance;

    beforeEach(() => {
      back.listener = undefined;
      addListener = jest
        .spyOn(BackHandler, 'addEventListener')
        .mockImplementation((_eventName, listener) => {
          back.listener = listener;
          return { remove: removeListener };
        });
      exitApp = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined);
    });

    /** Presses Android Back: runs the listener Home added, as BackHandler does. */
    const pressBack = (): boolean | null | undefined => {
      const result: { handled: boolean | null | undefined } = { handled: undefined };
      act(() => {
        result.handled = back.listener?.({ type: 'hardwareBackPress', timeStamp: 0 });
      });
      return result.handled;
    };

    // The screens above Home stay mounted, so a listener added on mount would ask on them too.
    it('adds no Back listener until Home is focused', () => {
      renderScreen();
      expect(addListener).not.toHaveBeenCalled();

      focusHome();

      expect(addListener).toHaveBeenCalledTimes(1);
      expect(addListener).toHaveBeenCalledWith('hardwareBackPress', expect.any(Function));
    });

    it('asks before leaving, and keeps the app open on Back', () => {
      renderScreen();
      focusHome();

      expect(pressBack()).toBe(true);

      expect(screen.getByText('Are you sure you want to EXIT?')).toBeTruthy();
      expect(exitApp).not.toHaveBeenCalled();
    });

    it('closes the question and sends the app to the background on Yes', () => {
      renderScreen();
      focusHome();
      pressBack();

      fireEvent.press(screen.getByTestId('home-exit-dialog-confirm'));

      expect(exitApp).toHaveBeenCalledTimes(1);
      expect(screen.queryByText('Are you sure you want to EXIT?')).toBeNull();
    });

    it('closes the question and stays on Cancel', () => {
      renderScreen();
      focusHome();
      pressBack();

      fireEvent.press(screen.getByTestId('home-exit-dialog-cancel'));

      expect(exitApp).not.toHaveBeenCalled();
      expect(screen.queryByText('Are you sure you want to EXIT?')).toBeNull();
    });

    it('removes the Back listener when Home loses focus', () => {
      renderScreen();
      const blur = focusHome();
      expect(removeListener).not.toHaveBeenCalled();

      blur();

      expect(removeListener).toHaveBeenCalledTimes(1);
    });
  });
});
