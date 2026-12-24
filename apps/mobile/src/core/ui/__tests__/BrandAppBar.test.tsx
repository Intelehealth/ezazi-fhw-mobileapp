import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { PULL_EPOCH } from '@/core/db/schema';
import { iconPaths } from '@/core/ui/icons/iconPaths';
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
jest.mock('drizzle-orm/expo-sqlite', () => ({ useLiveQuery: jest.fn() }));
jest.mock('@/core/db', () => ({
  getDb: jest.fn(() => ({ select: () => ({ from: () => ({}) }) })),
}));

describe('BrandAppBar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPhase = 'idle';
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
});
