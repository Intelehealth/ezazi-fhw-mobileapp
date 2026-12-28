import '@/core/i18n';
import { Modal, Platform, StatusBar, StyleSheet, useWindowDimensions } from 'react-native';
import { act, render, screen, fireEvent, within } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { PULL_EPOCH } from '@/core/db/schema';
import { iconPaths } from '@/core/ui/icons/iconPaths';
import { AppIcon } from '@/core/ui/icons';
import { dimens } from '@/core/config/theme';
import { syncNow } from '@/core/session/manualSync';
import { checkEndShiftEntry, type EndShiftEntry } from '@/core/session/endShiftEntry';
import { showToast } from '@/core/utils/toast';
import * as calendar from '@/core/utils/calendar';
import { BrandAppBar } from '../BrandAppBar';
import { MenuCard } from '../MenuCard';

// Every <Path> the bar draws, read off the host tree — as icons.test.tsx does.
const paths = (): Record<string, unknown>[] => {
  const found: Record<string, unknown>[] = [];
  const walk = (node: ReactTestRendererJSON) => {
    if (node.type === 'RNSVGPath') found.push(node.props as Record<string, unknown>);
    for (const child of node.children ?? []) if (typeof child !== 'string') walk(child);
  };
  walk(screen.toJSON() as ReactTestRendererJSON);
  return found;
};

let mockPhase = 'idle';
jest.mock('@/core/session/dbBootstrap.store', () => ({
  useDbBootstrapStore: (select: (s: { phase: string }) => unknown) => select({ phase: mockPhase }),
}));
let mockStatus = 'authenticated';
let mockUserUuid: string | null = 'provider-1';
const mockLogout = jest.fn();
jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: (
    select: (s: { status: string; userUuid: string | null; logout: () => void }) => unknown,
  ) => select({ status: mockStatus, userUuid: mockUserUuid, logout: mockLogout }),
}));
const mockStartReset = jest.fn();
jest.mock('@/core/session/resetApp.store', () => ({
  useResetAppStore: (select: (s: { startReset: () => void }) => unknown) =>
    select({ startReset: mockStartReset }),
}));
jest.mock('@/core/session/endShiftEntry', () => ({ checkEndShiftEntry: jest.fn() }));
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));
// The bar reads its screen's navigation; no navigator here, so a stand-in.
const mockNavigate = jest.fn();
let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, isFocused: () => mockFocused }),
}));

const mockCheck = checkEndShiftEntry as jest.MockedFunction<typeof checkEndShiftEntry>;

/** Opens the menu and taps one of its rows. */
const tapRow = (testID: string) => {
  fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));
  fireEvent.press(screen.getByTestId(testID));
};

const ROWS = ['menu-card-reset', 'menu-card-logout', 'menu-card-end-shift'];
// The real jest window (750 wide, the tablet branch) for every test but the "touch areas on a
// phone" and "menu card on an Android phone" blocks, which set their own size and put it back.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual<{ default: () => unknown }>(
    'react-native/Libraries/Utilities/useWindowDimensions',
  );
  return { __esModule: true, default: jest.fn(actual.default) };
});
jest.mock('drizzle-orm/expo-sqlite', () => ({ useLiveQuery: jest.fn() }));
jest.mock('@/core/session/manualSync', () => ({ syncNow: jest.fn() }));
jest.mock('@/core/db', () => ({
  getDb: jest.fn(() => ({ select: () => ({ from: () => ({}) }) })),
}));

describe('BrandAppBar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPhase = 'idle';
    mockStatus = 'authenticated';
    mockUserUuid = 'provider-1';
    mockFocused = true;
  });

  // The navigator mounts the bar with no props; it wires both taps itself, on every screen.
  it('draws both icons, and both are buttons', () => {
    render(<BrandAppBar />);

    expect(screen.getByTestId('brand-app-bar')).toBeTruthy();

    // Two paths: the filled sync icon and the stroked menu icon (the menu card is closed).
    const drawn = paths();
    expect(drawn).toHaveLength(2);

    const filled = drawn.filter((p) => p.fill !== null);
    const stroked = drawn.filter((p) => p.fill === null);
    expect(filled).toHaveLength(1);
    expect(stroked).toHaveLength(1);
    expect(stroked[0].strokeWidth).toBe(iconPaths.menu.strokeWidth);

    expect(screen.getByRole('button', { name: 'Sync now' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeTruthy();
  });

  it('runs the manual sync when the sync icon is tapped', () => {
    render(<BrandAppBar />);

    fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));

    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  // The legacy's first-sync dialog blocks every tap until the first sync ends.
  it.each(['preparing', 'hydrating'])('keeps the sync icon off while the first sync is %s', (phase) => {
    mockPhase = phase;
    render(<BrandAppBar />);

    const button = screen.getByRole('button', { name: 'Sync now' });
    expect(button.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(button);
    expect(syncNow).not.toHaveBeenCalled();
  });

  // The icon works once the first sync is done, and after a failed one it is the way to retry.
  it.each(['idle', 'ready', 'failed'])('lets the sync icon run when the first sync is %s', (phase) => {
    mockPhase = phase;
    // 'ready' draws the Last Refreshed time, which reads this query.
    (useLiveQuery as jest.Mock).mockReturnValue({ data: [] });
    render(<BrandAppBar />);

    fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));

    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('opens the menu card when the menu is tapped', () => {
    render(<BrandAppBar />);
    expect(screen.queryByTestId('menu-card')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    expect(screen.getByTestId('menu-card')).toBeTruthy();
  });

  it('closes the menu card on a tap outside it', () => {
    render(<BrandAppBar />);
    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    fireEvent.press(screen.getByTestId('menu-card-scrim'));

    expect(screen.queryByTestId('menu-card')).toBeNull();
  });

  it('closes the menu card on the back button', () => {
    render(<BrandAppBar />);
    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    act(() => {
      screen.UNSAFE_getByType(MenuCard).findByType(Modal).props.onRequestClose();
    });

    expect(screen.queryByTestId('menu-card')).toBeNull();
  });

  // Plan C3.3: the legacy's first-sync dialog blocks the menu too.
  it.each(['preparing', 'hydrating'])('keeps the three rows off while the first sync is %s', (phase) => {
    mockPhase = phase;
    render(<BrandAppBar />);
    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    for (const row of ROWS) {
      expect(screen.getByTestId(row).props.accessibilityState.disabled).toBe(true);
    }
  });

  it('turns the three rows on once the first sync is not running', () => {
    render(<BrandAppBar />);
    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    for (const row of ROWS) {
      expect(screen.getByTestId(row).props.accessibilityState.disabled).toBe(false);
    }
  });

  // Plan C3.1: each row closes the menu first, then acts.
  it('asks before logging out from the menu, and does not log out on the first tap', () => {
    render(<BrandAppBar />);
    tapRow('menu-card-logout');

    expect(screen.queryByTestId('menu-card')).toBeNull();
    expect(screen.getByText('Are you sure you want to Logout?')).toBeTruthy();
    expect(mockLogout).not.toHaveBeenCalled();
  });

  it('logs out on Yes and closes the question', () => {
    render(<BrandAppBar />);
    tapRow('menu-card-logout');

    fireEvent.press(screen.getByTestId('logout-dialog-confirm'));

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  it('stays logged in on Cancel and closes the question', () => {
    render(<BrandAppBar />);
    tapRow('menu-card-logout');

    fireEvent.press(screen.getByTestId('logout-dialog-cancel'));

    expect(mockLogout).not.toHaveBeenCalled();
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  // Plan C3.2: the row only starts the store; its dialogs are mounted once, in RootNavigator.
  it('starts Reset app from the menu, after closing the menu', () => {
    render(<BrandAppBar />);
    tapRow('menu-card-reset');

    expect(screen.queryByTestId('menu-card')).toBeNull();
    expect(mockStartReset).toHaveBeenCalledTimes(1);
  });

  // Plan C3.4: End Shift checks first, in the legacy order.
  it('opens End Shift when the nurse is online and holds a visit', async () => {
    mockCheck.mockResolvedValue('open');
    render(<BrandAppBar />);
    tapRow('menu-card-end-shift');
    await act(async () => {});

    expect(screen.queryByTestId('menu-card')).toBeNull();
    expect(mockCheck).toHaveBeenCalledWith('provider-1');
    expect(mockNavigate).toHaveBeenCalledWith('EndShift');
  });

  it('shows the Internet connection lost dialog when offline, and Ok closes it', async () => {
    mockCheck.mockResolvedValue('offline');
    render(<BrandAppBar />);
    tapRow('menu-card-end-shift');
    await act(async () => {});

    expect(screen.getByText('Internet connection lost!')).toBeTruthy();
    expect(mockNavigate).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('end-shift-offline-dialog-confirm'));

    expect(screen.queryByText('Internet connection lost!')).toBeNull();
  });

  it('toasts, then asks to log out, when the nurse holds no visit', async () => {
    mockCheck.mockResolvedValue('noneHeld');
    render(<BrandAppBar />);
    tapRow('menu-card-end-shift');
    await act(async () => {});

    expect(showToast).toHaveBeenCalledWith('No more visits/patients to assign other nurse.');
    expect(screen.getByText('Are you sure you want to Logout?')).toBeTruthy();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('shows nothing when the check could not read the visits', async () => {
    mockCheck.mockResolvedValue(null);
    render(<BrandAppBar />);
    tapRow('menu-card-end-shift');
    await act(async () => {});

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(screen.queryByText('Internet connection lost!')).toBeNull();
    expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
  });

  // The screen may change while the check runs; only the bar on top acts, on every result.
  it.each(['open', 'offline', 'noneHeld'] as const)(
    "does nothing on '%s' when its screen lost focus during the check",
    async (entry) => {
      const pending: { resolve: (result: EndShiftEntry | null) => void } = {
        resolve: () => undefined,
      };
      mockCheck.mockReturnValue(
        new Promise<EndShiftEntry | null>((resolve) => {
          pending.resolve = resolve;
        }),
      );
      render(<BrandAppBar />);
      tapRow('menu-card-end-shift');

      // Focused at the tap, so the check ran; then another screen opened on top.
      expect(mockCheck).toHaveBeenCalledTimes(1);
      mockFocused = false;

      await act(async () => {
        pending.resolve(entry);
      });

      expect(mockNavigate).not.toHaveBeenCalled();
      expect(showToast).not.toHaveBeenCalled();
      expect(screen.queryByText('Internet connection lost!')).toBeNull();
      expect(screen.queryByText('Are you sure you want to Logout?')).toBeNull();
    },
  );

  it('checks only once when End Shift is tapped again while the first check runs', async () => {
    const pending: { resolve: (entry: EndShiftEntry | null) => void } = { resolve: () => undefined };
    mockCheck.mockReturnValue(
      new Promise<EndShiftEntry | null>((resolve) => {
        pending.resolve = resolve;
      }),
    );
    render(<BrandAppBar />);
    tapRow('menu-card-end-shift');
    tapRow('menu-card-end-shift');

    expect(mockCheck).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve('open');
    });

    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  // Home stays mounted the whole shift, so End Shift must work again once a check has ended.
  it('runs the check again on a later tap, once the first check has ended', async () => {
    mockCheck.mockResolvedValue('offline');
    render(<BrandAppBar />);
    tapRow('menu-card-end-shift');
    await act(async () => {});
    fireEvent.press(screen.getByTestId('end-shift-offline-dialog-confirm'));

    tapRow('menu-card-end-shift');
    await act(async () => {});

    expect(mockCheck).toHaveBeenCalledTimes(2);
  });

  it('shows a dash and never opens the database before the schema is in', () => {
    render(<BrandAppBar />);

    expect(screen.getByText('—')).toBeTruthy();
    expect(getDb).not.toHaveBeenCalled();
  });

  it('does not open the database while the schema is still being made', () => {
    mockPhase = 'preparing';

    render(<BrandAppBar />);

    expect(screen.getByText('—')).toBeTruthy();
    expect(getDb).not.toHaveBeenCalled();
  });

  it('shows a dash on the first frame, before the query has a result', () => {
    mockPhase = 'ready';
    (useLiveQuery as jest.Mock).mockReturnValue({ data: [] });

    render(<BrandAppBar />);

    expect(screen.getByText('—')).toBeTruthy();
  });

  it('shows a dash while the cursor is still at the epoch', () => {
    mockPhase = 'ready';
    (useLiveQuery as jest.Mock).mockReturnValue({ data: [{ cursor: PULL_EPOCH }] });

    render(<BrandAppBar />);

    expect(screen.getByText('—')).toBeTruthy();
  });

  it('shows the stored pull cursor in the legacy format', () => {
    mockPhase = 'ready';
    (useLiveQuery as jest.Mock).mockReturnValue({ data: [{ cursor: '2026-12-02 16:44:49' }] });

    render(<BrandAppBar />);

    expect(screen.getByText('02 Dec 2026 16:44')).toBeTruthy();
  });

  it('keeps the leading zero on a morning hour', () => {
    mockPhase = 'ready';
    (useLiveQuery as jest.Mock).mockReturnValue({ data: [{ cursor: '2026-12-02 09:05:00' }] });

    render(<BrandAppBar />);

    expect(screen.getByText('02 Dec 2026 09:05')).toBeTruthy();
  });

  // The column keeps the legacy's trailing space (see PULL_EPOCH). Node's dates read it
  // anyway, so this checks what the formatter is given.
  it('trims the trailing space off the stored cursor before formatting it', () => {
    mockPhase = 'ready';
    (useLiveQuery as jest.Mock).mockReturnValue({ data: [{ cursor: '2026-12-02 16:44:49 ' }] });
    const formatTime = jest.spyOn(calendar, 'format24HourTime');

    render(<BrandAppBar />);

    expect(screen.getByText('02 Dec 2026 16:44')).toBeTruthy();
    expect(formatTime).toHaveBeenCalledWith('2026-12-02 16:44:49');
    formatTime.mockRestore();
  });

  // The bar belongs to a logged-in session. PrivacyNotice is also reachable before
  // login, and there it must show nothing at all.
  describe('before login', () => {
    it.each(['unknown', 'needsSetup', 'needsLogin'])('draws nothing at all when the status is %s', (status) => {
      mockStatus = status;

      render(<BrandAppBar />);

      expect(screen.queryByTestId('brand-app-bar')).toBeNull();
      expect(screen.queryByText('Last Refreshed')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull();
      expect(paths()).toHaveLength(0);
    });

    it.each(['unknown', 'needsSetup', 'needsLogin'])(
      'keeps the status bar height, see-through, when the status is %s',
      (status) => {
        mockStatus = status;

        render(<BrandAppBar />);

        const style = StyleSheet.flatten(screen.getByTestId('brand-app-bar-hidden').props.style);
        expect(style.height).toBeDefined();
        expect(style.backgroundColor).toBeUndefined();
      },
    );

    it('draws the bar once someone is logged in', () => {
      render(<BrandAppBar />);

      expect(screen.getByTestId('brand-app-bar')).toBeTruthy();
      expect(screen.queryByTestId('brand-app-bar-hidden')).toBeNull();
    });
  });
  // The jest window is 750 wide, so these run the TABLET branch (scale 1.25):
  // sync icon 33, menu box 38, gap 14. The sums below hold on the phone branch too.
  describe('touch areas', () => {
    const MIN_TOUCH = 48;

    const renderBar = () => render(<BrandAppBar />);

    it('gives the sync button a 48 x 48 touch area', () => {
      renderBar();

      const button = screen.getByRole('button', { name: 'Sync now' });
      const slop = button.props.hitSlop as { top: number; bottom: number; left: number; right: number };
      const size = within(button).UNSAFE_getByType(AppIcon).props.size as number;

      expect(size + slop.top + slop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(size + slop.left + slop.right).toBeGreaterThanOrEqual(MIN_TOUCH);
    });

    it('gives the menu button a 48 x 48 touch area', () => {
      renderBar();

      const button = screen.getByRole('button', { name: 'Open menu' });
      const slop = button.props.hitSlop as { top: number; bottom: number; left: number; right: number };
      const box = StyleSheet.flatten(button.props.style) as { width: number; height: number };

      expect(box.height + slop.top + slop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(box.width + slop.left + slop.right).toBeGreaterThanOrEqual(MIN_TOUCH);
    });

    it('keeps the two touch areas apart, inside the gap between the buttons', () => {
      renderBar();

      const sync = screen.getByRole('button', { name: 'Sync now' });
      const menu = screen.getByRole('button', { name: 'Open menu' });
      const gap = (StyleSheet.flatten(sync.props.style) as { marginRight: number }).marginRight;
      const syncRight = (sync.props.hitSlop as { right: number }).right;
      const menuLeft = (menu.props.hitSlop as { left: number }).left;

      expect(syncRight + menuLeft).toBeLessThanOrEqual(gap);
    });

    // The container holding both buttons fills the row's height and reaches the screen
    // edge, so their reach areas stay inside it and survive a parent that clips.
    it('stretches the container that holds the buttons to the row height', () => {
      renderBar();

      const actions = StyleSheet.flatten(screen.getByTestId('brand-app-bar-actions').props.style);
      expect(actions.alignSelf).toBe('stretch');
    });
  });
  // The block above runs the tablet branch, where the old fixed slops would also have
  // passed. These are the phone numbers, worked out from the phone tokens.
  describe('touch areas on a phone', () => {
    const MIN_TOUCH = 48;
    const window = useWindowDimensions as unknown as jest.Mock;
    const realWindow = window.getMockImplementation();

    beforeEach(() => {
      window.mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 });
    });

    afterAll(() => {
      window.mockImplementation(realWindow);
    });

    const renderBar = () => render(<BrandAppBar />);

    it('gives the sync button a 26 icon in a 48 x 48 touch area', () => {
      renderBar();

      const button = screen.getByRole('button', { name: 'Sync now' });
      const slop = button.props.hitSlop as { top: number; bottom: number; left: number; right: number };
      const size = within(button).UNSAFE_getByType(AppIcon).props.size as number;

      expect(size).toBe(26);
      expect(slop).toEqual({ top: 11, bottom: 11, left: 18, right: 4 });
      expect(size + slop.top + slop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(size + slop.left + slop.right).toBeGreaterThanOrEqual(MIN_TOUCH);
    });

    it('gives the menu button a 30 x 30 box in a 48 x 48 touch area', () => {
      renderBar();

      const button = screen.getByRole('button', { name: 'Open menu' });
      const slop = button.props.hitSlop as { top: number; bottom: number; left: number; right: number };
      const box = StyleSheet.flatten(button.props.style) as { width: number; height: number };

      expect(box.width).toBe(30);
      expect(box.height).toBe(30);
      expect(slop).toEqual({ top: 9, bottom: 9, left: 4, right: 14 });
      expect(box.height + slop.top + slop.bottom).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(box.width + slop.left + slop.right).toBeGreaterThanOrEqual(MIN_TOUCH);
    });

    it('keeps the two touch areas apart, inside the gap between the buttons', () => {
      renderBar();

      const sync = screen.getByRole('button', { name: 'Sync now' });
      const menu = screen.getByRole('button', { name: 'Open menu' });
      const gap = (StyleSheet.flatten(sync.props.style) as { marginRight: number }).marginRight;
      const syncRight = (sync.props.hitSlop as { right: number }).right;
      const menuLeft = (menu.props.hitSlop as { left: number }).left;

      expect(syncRight + menuLeft).toBeLessThanOrEqual(gap);
    });
  });
  // jest runs as iOS, so the status-bar height is 0 everywhere above.
  describe('on Android', () => {
    const platform = Platform as { OS: string };
    const realOS = platform.OS;
    const realHeight = StatusBar.currentHeight;

    beforeEach(() => {
      platform.OS = 'android';
      StatusBar.currentHeight = 24;
    });

    afterEach(() => {
      platform.OS = realOS;
      StatusBar.currentHeight = realHeight;
    });

    it('keeps the status bar height while logged out', () => {
      mockStatus = 'needsLogin';

      render(<BrandAppBar />);

      const style = StyleSheet.flatten(screen.getByTestId('brand-app-bar-hidden').props.style);
      expect(style.height).toBe(24);
    });

    it('pads the bar below the status bar once logged in', () => {
      render(<BrandAppBar />);

      const style = StyleSheet.flatten(screen.getByTestId('brand-app-bar').props.style);
      expect(style.paddingTop).toBe(24);
    });
  });
  // The card opens just under the bar: the status bar, the bar's row, then its 1 dp bottom border.
  describe('menu card on an Android phone', () => {
    const platform = Platform as { OS: string };
    const realOS = platform.OS;
    const realHeight = StatusBar.currentHeight;
    const window = useWindowDimensions as unknown as jest.Mock;
    const realWindow = window.getMockImplementation();

    beforeEach(() => {
      platform.OS = 'android';
      StatusBar.currentHeight = 24;
      window.mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 });
    });

    afterEach(() => {
      platform.OS = realOS;
      StatusBar.currentHeight = realHeight;
      window.mockImplementation(realWindow);
    });

    it("opens the card at the bar's bottom edge", () => {
      render(<BrandAppBar />);

      fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

      expect(screen.UNSAFE_getByType(MenuCard).props.top).toBe(24 + dimens.appBarHeight + 1);
    });
  });
});
