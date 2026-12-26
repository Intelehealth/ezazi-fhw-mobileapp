import '@/core/i18n';
import { Platform, StatusBar, StyleSheet, useWindowDimensions } from 'react-native';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { PULL_EPOCH } from '@/core/db/schema';
import { iconPaths } from '@/core/ui/icons/iconPaths';
import { AppIcon } from '@/core/ui/icons';
import { BrandAppBar } from '../BrandAppBar';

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
jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: (select: (s: { status: string }) => unknown) => select({ status: mockStatus }),
}));
// Left on the real jest window (750 wide, the tablet branch) for every test but the
// "touch areas on a phone" block, which sets its own size and puts this back afterwards.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual<{ default: () => unknown }>(
    'react-native/Libraries/Utilities/useWindowDimensions',
  );
  return { __esModule: true, default: jest.fn(actual.default) };
});
jest.mock('drizzle-orm/expo-sqlite', () => ({ useLiveQuery: jest.fn() }));
jest.mock('@/core/db', () => ({
  getDb: jest.fn(() => ({ select: () => ({ from: () => ({}) }) })),
}));

describe('BrandAppBar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPhase = 'idle';
    mockStatus = 'authenticated';
  });

  it('renders a static menu icon when no menu handler is given', () => {
    render(<BrandAppBar />);

    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull();
  });

  it('calls onMenuPress when the menu is tapped', () => {
    const onMenuPress = jest.fn();
    render(<BrandAppBar onMenuPress={onMenuPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Open menu' }));

    expect(onMenuPress).toHaveBeenCalledTimes(1);
  });

  it('renders a static sync icon when no sync handler is given', () => {
    render(<BrandAppBar />);

    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
  });

  it('calls onSyncPress when the sync icon is tapped', () => {
    const onSyncPress = jest.fn();
    render(<BrandAppBar onSyncPress={onSyncPress} />);

    fireEvent.press(screen.getByRole('button', { name: 'Sync now' }));

    expect(onSyncPress).toHaveBeenCalledTimes(1);
  });

  // The navigator mounts the bar with no props; the taps are wired inside core later.
  it('draws both icons with no props, and neither is a button', () => {
    render(<BrandAppBar />);

    expect(screen.getByTestId('brand-app-bar')).toBeTruthy();

    // Two paths: the filled sync icon and the stroked menu icon.
    const drawn = paths();
    expect(drawn).toHaveLength(2);

    const filled = drawn.filter((p) => p.fill !== null);
    const stroked = drawn.filter((p) => p.fill === null);
    expect(filled).toHaveLength(1);
    expect(stroked).toHaveLength(1);
    expect(stroked[0].strokeWidth).toBe(iconPaths.menu.strokeWidth);

    expect(screen.queryByRole('button', { name: 'Sync now' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull();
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

  // The bar belongs to a logged-in session. PrivacyNotice is also reachable before
  // login, and there it must show nothing at all.
  describe('before login', () => {
    it.each(['unknown', 'needsSetup', 'needsLogin'])('draws nothing at all when the status is %s', (status) => {
      mockStatus = status;

      render(<BrandAppBar onMenuPress={jest.fn()} onSyncPress={jest.fn()} />);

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

    const renderBar = () => render(<BrandAppBar onSyncPress={jest.fn()} onMenuPress={jest.fn()} />);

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

    const renderBar = () => render(<BrandAppBar onSyncPress={jest.fn()} onMenuPress={jest.fn()} />);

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
});
