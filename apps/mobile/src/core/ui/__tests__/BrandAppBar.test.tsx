import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { getDb } from '@/core/db';
import { PULL_EPOCH } from '@/core/db/schema';
import { BrandAppBar } from '../BrandAppBar';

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
