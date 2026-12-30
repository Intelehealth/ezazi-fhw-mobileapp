import { act, render, screen } from '@testing-library/react-native';
import { RootNavigator, navigationRef, openNotificationScreen } from '../RootNavigator';
import { endRegistrationIfOffStack } from '../registrationWatch';
import { useAuthStore } from '@/core/session/auth.store';
import type { AuthStatus } from '@/core/session/auth.store';
import { isValidElement, type ReactNode } from 'react';
import { noHeaderOnPurple, ownHeader } from '../screenOptions';
import { ResetAppDialogs } from '@/core/ui/ResetAppDialogs';

// RootNavigator only cares about `status` — every screen it can render is
// mocked down to a bare marker so this test exercises its own routing logic
// (which screen set is mounted, which one is initial) and nothing inside
// the real screens (forms, permissions, SVG, location pickers, …).
// No JSX here: babel-plugin-jest-hoist forbids a jest.mock() factory from
// closing over any out-of-scope variable (including an outer `React`/`Text`
// import), so each marker is built with plain `require(...).createElement`.
function mockScreen(name: string) {
  return () => require('react').createElement(require('react-native').Text, null, name);
}

jest.mock('@/features/auth/screens/SplashScreen', () => ({ SplashScreen: mockScreen('SplashScreen') }));
jest.mock('@/features/auth/screens/SetupScreen', () => ({ SetupScreen: mockScreen('SetupScreen') }));
jest.mock('@/features/auth/screens/LoginScreen', () => ({ LoginScreen: mockScreen('LoginScreen') }));
jest.mock('@/features/auth/screens/PrivacyNoticeScreen', () => ({
  PrivacyNoticeScreen: mockScreen('PrivacyNoticeScreen'),
}));
jest.mock('@/features/auth/screens/ForgotPasswordRequestOtpScreen', () => ({
  ForgotPasswordRequestOtpScreen: mockScreen('ForgotPasswordRequestOtpScreen'),
}));
jest.mock('@/features/auth/screens/ForgotPasswordVerifyOtpScreen', () => ({
  ForgotPasswordVerifyOtpScreen: mockScreen('ForgotPasswordVerifyOtpScreen'),
}));
jest.mock('@/features/auth/screens/ForgotPasswordResetScreen', () => ({
  ForgotPasswordResetScreen: mockScreen('ForgotPasswordResetScreen'),
}));
jest.mock('@/features/home/screens/HomeScreen', () => ({ HomeScreen: mockScreen('HomeScreen') }));

jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: Object.assign(jest.fn(), { subscribe: jest.fn() }),
}));
// Only the calls are checked here; registrationWatch.test checks what the watcher does.
jest.mock('../registrationWatch', () => ({ endRegistrationIfOffStack: jest.fn() }));
// A fixed 'idle' status keeps the Reset app dialogs closed in these tests.
jest.mock('@/core/session/resetApp.store', () => ({
  useResetAppStore: (select: (s: Record<string, unknown>) => unknown) =>
    select({
      status: 'idle',
      progress: 0,
      exiting: false,
      startReset: jest.fn(),
      syncAndExit: jest.fn(),
      exitApp: jest.fn(),
      dismiss: jest.fn(),
    }),
}));

function setStatus(status: AuthStatus) {
  (useAuthStore as unknown as jest.Mock).mockImplementation(
    (selector: (s: { status: AuthStatus }) => unknown) => selector({ status }),
  );
}

type RouteElementProps = { name?: string; options?: unknown; children?: ReactNode };

/** The options of every registration of a route, read off the tree RootNavigator returns. */
function optionsOf(routeName: string): unknown[] {
  const found: unknown[] = [];
  const walk = (node: ReactNode): void => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (isValidElement<RouteElementProps>(node)) {
      if (node.props.name === routeName) found.push(node.props.options);
      walk(node.props.children);
    }
  };
  walk(RootNavigator({}) as ReactNode);
  return found;
}

describe('RootNavigator', () => {
  it('shows only Splash while status is unknown', () => {
    setStatus('unknown');
    render(<RootNavigator />);

    expect(screen.getByText('SplashScreen')).toBeTruthy();
    expect(screen.queryByText('SetupScreen')).toBeNull();
    expect(screen.queryByText('LoginScreen')).toBeNull();
    expect(screen.queryByText('HomeScreen')).toBeNull();
  });

  it('opens on Setup for a first-run device (needsSetup)', () => {
    setStatus('needsSetup');
    render(<RootNavigator />);

    expect(screen.getByText('SetupScreen')).toBeTruthy();
    expect(screen.queryByText('LoginScreen')).toBeNull();
  });

  it('opens on Login for a returning device with an expired session (needsLogin)', () => {
    setStatus('needsLogin');
    render(<RootNavigator />);

    expect(screen.getByText('LoginScreen')).toBeTruthy();
    expect(screen.queryByText('SetupScreen')).toBeNull();
  });

  // The real start-up path: the stack mounts with Splash ('unknown'), THEN bootstrap() decides.
  // initialRouteName is ignored after the first mount, so the first registered screen wins.
  it('moves from Splash to Login (not Setup) when bootstrap finds an expired session', () => {
    setStatus('unknown');
    const { rerender } = render(<RootNavigator />);

    setStatus('needsLogin');
    rerender(<RootNavigator />);

    expect(screen.getByText('LoginScreen')).toBeTruthy();
    expect(screen.queryByText('SetupScreen')).toBeNull();
  });

  it('moves from Splash to Setup when bootstrap finds a first-run device', () => {
    setStatus('unknown');
    const { rerender } = render(<RootNavigator />);

    setStatus('needsSetup');
    rerender(<RootNavigator />);

    expect(screen.getByText('SetupScreen')).toBeTruthy();
    expect(screen.queryByText('LoginScreen')).toBeNull();
  });

  it('lands on Login (not Setup) after logout', () => {
    setStatus('authenticated');
    const { rerender } = render(<RootNavigator />);

    setStatus('needsLogin');
    rerender(<RootNavigator />);

    expect(screen.getByText('LoginScreen')).toBeTruthy();
    expect(screen.queryByText('SetupScreen')).toBeNull();
  });

  it('shows no app bar on the auth screens (navigator default is noHeader)', () => {
    setStatus('needsLogin');
    render(<RootNavigator />);

    expect(screen.queryByTestId('brand-app-bar')).toBeNull();
    // Logged out, the bar hides itself anyway; only its hidden spacer shows it was mounted.
    expect(screen.queryByTestId('brand-app-bar-hidden')).toBeNull();
  });

  it('shows the app bar on authenticated screens by default (group opts in)', () => {
    setStatus('authenticated');
    render(<RootNavigator />);

    expect(screen.getByTestId('brand-app-bar')).toBeTruthy();
  });

  // Plan C3.2: the dialogs follow one shared status, so they are mounted once, not in every bar.
  it('mounts the Reset app dialogs once', () => {
    setStatus('authenticated');
    render(<RootNavigator />);

    // One app bar is on screen here; a copy inside it would make this 2.
    expect(screen.UNSAFE_getAllByType(ResetAppDialogs)).toHaveLength(1);
  });

  // The splash is brand purple, so its status bar icons are white.
  it('gives Splash the white-icon preset', () => {
    setStatus('unknown');

    expect(optionsOf('Splash')).toEqual([noHeaderOnPurple]);
  });

  it('shows only Home when authenticated', () => {
    setStatus('authenticated');
    render(<RootNavigator />);

    expect(screen.getByText('HomeScreen')).toBeTruthy();
    expect(screen.queryByText('SetupScreen')).toBeNull();
    expect(screen.queryByText('LoginScreen')).toBeNull();
    expect(screen.queryByText('SplashScreen')).toBeNull();
  });

  // Their own header on white: no brand app bar above it.
  it('gives End Shift and Transfer Patients To their own header, not the app bar', () => {
    setStatus('authenticated');

    expect(optionsOf('EndShift')).toEqual([ownHeader]);
    expect(optionsOf('TransferPatients')).toEqual([ownHeader]);
  });

  // Ends a draft whose screens left without a save or discard (sign-out is the store's own).
  it('runs the registration watcher when the container is ready and on each change', () => {
    const watch = endRegistrationIfOffStack as jest.Mock;
    watch.mockClear();
    setStatus('needsLogin');
    render(<RootNavigator />);

    expect(watch).toHaveBeenCalledTimes(1);
    expect(watch).toHaveBeenLastCalledWith(navigationRef.getRootState());

    act(() => navigationRef.navigate('Setup'));

    expect(watch).toHaveBeenCalledTimes(2);
    expect(watch).toHaveBeenLastCalledWith(navigationRef.getRootState());
  });
});

describe('openNotificationScreen', () => {
  let isReady: jest.SpyInstance;
  let dispatch: jest.SpyInstance;

  beforeEach(() => {
    isReady = jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    dispatch = jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => undefined);
  });

  afterEach(() => {
    isReady.mockRestore();
    dispatch.mockRestore();
  });

  const tap = { kind: 'testKind', shownAt: '1', buttonId: 'default', opens: 'Home', params: { patientUuid: 'p1' } };

  it('goes back to the screen the tap names, or opens it, with its params', () => {
    openNotificationScreen(tap);

    expect(dispatch).toHaveBeenCalledWith({
      type: 'NAVIGATE',
      payload: { name: 'Home', params: { patientUuid: 'p1' }, pop: true },
    });
  });

  it('passes on the button a button press came from', () => {
    openNotificationScreen({ ...tap, buttonId: 'open' });

    expect(dispatch).toHaveBeenCalledWith({
      type: 'NAVIGATE',
      payload: { name: 'Home', params: { patientUuid: 'p1', button: 'open' }, pop: true },
    });
  });

  it('does nothing for a tap that names no screen', () => {
    openNotificationScreen({ ...tap, opens: undefined });

    expect(dispatch).not.toHaveBeenCalled();
  });

  it('does nothing before navigation is ready', () => {
    isReady.mockReturnValue(false);

    openNotificationScreen(tap);

    expect(dispatch).not.toHaveBeenCalled();
  });
});
