import { act, render } from '@testing-library/react-native';
import { onTablesChanged } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { encounter, visit, visitAttribute, type Visit } from '@/core/db/schema';
import { useAuthStore } from '@/core/session/auth.store';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';
import { logger } from '@/core/utils/logger';
import { useActiveVisits } from '../activeVisits';

// expo-sqlite cannot load under Node. The repository has its own tests (visit.test.ts).
jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle'), onTablesChanged: jest.fn() }));
jest.mock('@/core/db/repositories', () => ({
  visitRepo: { findActiveVisitsByProvider: jest.fn() },
}));
// Only one selector of each store matters here.
jest.mock('@/core/session/auth.store', () => ({ useAuthStore: jest.fn() }));
jest.mock('@/core/session/dbBootstrap.store', () => ({ useDbBootstrapStore: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockFind = visitRepo.findActiveVisitsByProvider as jest.MockedFunction<
  typeof visitRepo.findActiveVisitsByProvider
>;
const mockOnTablesChanged = onTablesChanged as jest.MockedFunction<typeof onTablesChanged>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PROVIDER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const NEWER = { uuid: 'visit-2' } as unknown as Visit;
const OLDER = { uuid: 'visit-1' } as unknown as Visit;

let provider: string | null = PROVIDER_UUID;
let phase = 'ready';
const unsubscribe = jest.fn();
let tablesChanged: () => void = () => undefined;

let seen: (Visit[] | null)[] = [];

function Probe() {
  seen.push(useActiveVisits());
  return null;
}

const latest = () => seen[seen.length - 1];

describe('useActiveVisits', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
    provider = PROVIDER_UUID;
    phase = 'ready';
    (useAuthStore as unknown as jest.Mock).mockImplementation(
      (select: (s: { userUuid: string | null }) => unknown) => select({ userUuid: provider }),
    );
    (useDbBootstrapStore as unknown as jest.Mock).mockImplementation(
      (select: (s: { phase: string }) => unknown) => select({ phase }),
    );
    mockFind.mockReturnValue([NEWER, OLDER]);
    mockOnTablesChanged.mockImplementation((_tables, listener) => {
      tablesChanged = listener;
      return unsubscribe;
    });
  });

  it('reads the open visits this nurse holds once the database is ready', () => {
    render(<Probe />);

    expect(mockFind).toHaveBeenCalledWith(PROVIDER_UUID, 'db-handle');
    expect(latest()).toEqual([NEWER, OLDER]);
  });

  // On a fresh login Home draws before the tables exist.
  it('is null and reads nothing until the database is ready', () => {
    phase = 'hydrating';
    render(<Probe />);

    expect(latest()).toBeNull();
    expect(mockFind).not.toHaveBeenCalled();
    expect(mockOnTablesChanged).not.toHaveBeenCalled();
  });

  it('reads once the database turns ready', () => {
    phase = 'preparing';
    const { rerender } = render(<Probe />);
    expect(mockFind).not.toHaveBeenCalled();

    phase = 'ready';
    rerender(<Probe />);

    expect(latest()).toEqual([NEWER, OLDER]);
  });

  it('reads again for the new nurse when the provider changes', () => {
    const { rerender } = render(<Probe />);
    expect(mockFind).toHaveBeenLastCalledWith(PROVIDER_UUID, 'db-handle');

    provider = 'provider-next';
    rerender(<Probe />);

    expect(mockFind).toHaveBeenLastCalledWith('provider-next', 'db-handle');
  });

  it('is empty with no logged-in provider, and reads no visits', () => {
    provider = null;
    render(<Probe />);

    expect(mockFind).not.toHaveBeenCalled();
    expect(latest()).toEqual([]);
  });

  it('is empty when the read throws, and logs the error only', () => {
    const failure = new Error('database is locked');
    mockFind.mockImplementation(() => {
      throw failure;
    });
    render(<Probe />);

    expect(latest()).toEqual([]);
    // Exactly two arguments: a visit row is patient data.
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('[ActiveVisits] Read failed', failure);
  });

  // "Open" and "held by" read tbl_encounter and tbl_visit_attribute too (tripwire 3).
  // Not tbl_obs: an observation never changes who holds a visit.
  it('watches exactly the three tables the rule reads', () => {
    render(<Probe />);

    expect(mockOnTablesChanged).toHaveBeenCalledWith(
      [visit, encounter, visitAttribute],
      expect.any(Function),
    );
  });

  it('reads again when one of those tables changes', () => {
    render(<Probe />);
    mockFind.mockReturnValue([OLDER]);

    act(() => {
      tablesChanged();
    });

    expect(mockFind).toHaveBeenCalledTimes(2);
    expect(latest()).toEqual([OLDER]);
  });

  it('stops listening when it unmounts', () => {
    const { unmount } = render(<Probe />);

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
