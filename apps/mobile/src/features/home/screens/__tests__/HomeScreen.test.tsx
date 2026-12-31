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

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: jest.fn(),
}));

// The real hook needs a navigator. The Back tests run the focus callback themselves.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: jest.fn(),
}));

// The part of day comes from the clock; the hook has its own tests. Fixed here, so the
// greeting reads the same at any hour.
const mockPartOfDay = jest.fn();
jest.mock('../../stores/partOfDay', () => ({ usePartOfDay: () => mockPartOfDay() }));

// The cards come from the live read, which has its own tests. Fixed here.
const mockHomePatients = jest.fn();
jest.mock('../../stores/useHomePatients', () => ({ useHomePatients: () => mockHomePatients() }));

// What the read gives: most urgent first, the visit uuid as the id.
const PATIENTS = [
  { id: 'visit-1', name: 'Priya Jadhav', openmrsId: 'ID-987653', age: 28, bedNumber: '52' },
  { id: 'visit-2', name: 'Asha Patil', openmrsId: 'ID-987654', age: 25, bedNumber: 'NA' },
];

const mockNavigate = jest.fn();
const mockIsFocused = jest.fn();
const mockFocusEffect = useFocusEffect as jest.Mock;

// The bootstrap test swaps `initialise` in the real store; beforeEach puts the real one back before each render.
const realInitialise = useDbBootstrapStore.getState().initialise;

// jest.setup.js mocks safe-area-context, so this is already a jest.fn: spyOn would
// save no restore step. Keep its own implementation to put back after each test.
const insetsMock = SafeAreaContext.useSafeAreaInsets as jest.Mock;
const defaultInsets = insetsMock.getMockImplementation();

function renderScreen() {
  const navigation = { navigate: mockNavigate, isFocused: mockIsFocused } as never;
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
  let userName: string | null = 'Payal';

  beforeEach(() => {
    jest.clearAllMocks();
    userName = 'Payal';
    mockPartOfDay.mockReturnValue('afternoon');
    mockHomePatients.mockReturnValue(PATIENTS);
    mockIsFocused.mockReturnValue(true);
    // The Figma tablet: tablet tokens come out at exactly the Figma numbers here.
    setWindow(800, 1280);
    useDbBootstrapStore.setState({
      phase: 'ready',
      initialise: realInitialise,
      devVisitUuid: null,
    });
    (useAuthStore as unknown as jest.Mock).mockImplementation(
      (selector: (s: { userUuid: string; userName: string | null }) => unknown) =>
        selector({ userUuid: 'provider-1', userName }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    insetsMock.mockImplementation(defaultInsets);
  });

  it('draws the blocks in the Figma order', () => {
    renderScreen();

    expect(testIdsInOrder(BLOCKS)).toEqual([...BLOCKS]);
  });

  // Plan C4: the name from the session, the part of day from the clock.
  it('greets the logged-in user by name, for the part of day', () => {
    userName = 'Asha';
    mockPartOfDay.mockReturnValue('morning');
    renderScreen();

    expect(screen.getByText('Good morning, Asha')).toBeTruthy();
  });

  // A device last logged in before names were kept has none: an empty name, as the legacy.
  it('greets with an empty name when the session has none', () => {
    userName = null;
    renderScreen();

    expect(screen.getByText(/^Good afternoon,\s*$/)).toBeTruthy();
  });

  // Plan C12 and D1: what the stat cards count waits on the labour module, so each shows a dash.
  it('shows a dash on each stat card', () => {
    renderScreen();

    expect(screen.getByLabelText('Patients in care, —')).toBeTruthy();
    expect(screen.getByLabelText('Outcome Pending, —')).toBeTruthy();
    expect(screen.getByLabelText('Completed Visit, —')).toBeTruthy();
    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  // Plan C8 and D6: nothing is due until the labour module gives Home a ready read.
  it('shows the banner with nothing scheduled', () => {
    renderScreen();

    expect(screen.getByText('No observations scheduled')).toBeTruthy();
    expect(screen.getByText('0 Patients')).toBeTruthy();
    expect(screen.queryByText(/Observations? due now/)).toBeNull();
  });

  // Plan C6 and C7: the read gives them most urgent first, and Home keeps that order.
  it('shows the patients the read gives, in that order', () => {
    renderScreen();

    expect(screen.getAllByTestId(/^home-patient-/).map((card) => card.props.testID)).toEqual([
      'home-patient-visit-1',
      'home-patient-visit-2',
    ]);
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('ID-987653 · Age : 28')).toBeTruthy();
    expect(screen.getByText('Bed No : 52')).toBeTruthy();
  });

  // On a fresh login the read is null until the database is ready.
  it('draws no patients section while the read has not answered', () => {
    mockHomePatients.mockReturnValue(null);
    renderScreen();

    expect(screen.queryByTestId('home-patients-block')).toBeNull();
  });

  // Arpan, 2026-12-25: with no patients in care the whole section is hidden, its gap too.
  it('draws no patients section when the nurse holds no visits', () => {
    mockHomePatients.mockReturnValue([]);
    renderScreen();

    expect(screen.queryByTestId('home-patients-block')).toBeNull();
  });

  // Plan C6.4.
  it("opens the tapped visit's Timeline", () => {
    renderScreen();

    fireEvent.press(screen.getByTestId('home-patient-visit-2'));

    expect(mockNavigate).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('Timeline', { visitUuid: 'visit-2' });
  });

  // A second quick tap, once Timeline is on top, would hand the open Timeline the other
  // visit (navigate to the focused route's own name reuses it). Home is not focused then.
  it('does nothing on a card tap once Home has lost focus', () => {
    mockIsFocused.mockReturnValue(false);
    renderScreen();

    fireEvent.press(screen.getByTestId('home-patient-visit-2'));

    expect(mockNavigate).not.toHaveBeenCalled();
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

  // The consent step is skipped for now (settled 2026-11-23): this pins it (see goToAddPatient).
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

  // Home stays mounted under the screens above it: a tap that lands while one opens must
  // not stack a second screen, or a second registration step, on top.
  it.each([
    ['the Add patient banner', 'add-patient-banner'],
    ["the bottom bar's (+)", 'bottom-bar-add'],
    ['the search box', 'home-search'],
    ['View all', 'home-view-all'],
    ["the bottom bar's Patients item", 'bottom-bar-patients'],
  ])('does nothing on a tap on %s once Home has lost focus', (_name, testID) => {
    mockIsFocused.mockReturnValue(false);
    renderScreen();

    fireEvent.press(screen.getByTestId(testID));

    expect(mockNavigate).not.toHaveBeenCalled();
  });

  // Their replacements are wired: the search box, the banner, the bar's sync icon and its menu.
  it('no longer draws the old temporary Log-out button', () => {
    renderScreen();

    expect(screen.queryByTestId('home-temp-actions')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Log-out' })).toBeNull();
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
