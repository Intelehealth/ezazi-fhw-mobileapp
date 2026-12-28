import { act, render } from '@testing-library/react-native';
import { onTablesChanged } from '@/core/db';
import { obs, patient, type Visit } from '@/core/db/schema';
import { useActiveVisits } from '@/core/session/activeVisits';
import { logger } from '@/core/utils/logger';
import { readHeldPatients, type ShiftPatient } from '../../data/shift.repository';
import { useHeldPatients } from '../useHeldPatients';

// expo-sqlite cannot load under Node. The read has its own tests against a real database.
jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle'), onTablesChanged: jest.fn() }));
jest.mock('@/core/session/activeVisits', () => ({ useActiveVisits: jest.fn() }));
jest.mock('../../data/shift.repository', () => ({ readHeldPatients: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockRead = readHeldPatients as jest.MockedFunction<typeof readHeldPatients>;
const mockVisits = useActiveVisits as jest.MockedFunction<typeof useActiveVisits>;
const mockOnTablesChanged = onTablesChanged as jest.MockedFunction<typeof onTablesChanged>;

const VISITS = [{ uuid: 'visit-1' }] as unknown as Visit[];
const PRIYA: ShiftPatient = { id: 'visit-1', name: 'Priya Jadhav' };

const unsubscribe = jest.fn();
let tablesChanged: () => void = () => undefined;
let seen: (ShiftPatient[] | null)[] = [];

function Probe() {
  seen.push(useHeldPatients());
  return null;
}

const latest = () => seen[seen.length - 1];

describe('useHeldPatients', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
    mockVisits.mockReturnValue(VISITS);
    mockRead.mockReturnValue([PRIYA]);
    mockOnTablesChanged.mockImplementation((_tables, listener) => {
      tablesChanged = listener;
      return unsubscribe;
    });
  });

  it('reads the cards for the visits this nurse holds', () => {
    render(<Probe />);

    expect(mockRead).toHaveBeenCalledWith(VISITS, 'db-handle');
    expect(latest()).toEqual([PRIYA]);
  });

  it('is null and reads nothing while the visits are not read yet', () => {
    mockVisits.mockReturnValue(null);
    render(<Probe />);

    expect(latest()).toBeNull();
    expect(mockRead).not.toHaveBeenCalled();
  });

  // On a device the visits are null on the first draw, then filled; a sync can change them.
  it('reads again when the visits change, and stops the old listener', () => {
    mockVisits.mockReturnValue(null);
    const { rerender } = render(<Probe />);
    expect(mockRead).not.toHaveBeenCalled();

    mockVisits.mockReturnValue(VISITS);
    rerender(<Probe />);
    expect(mockRead).toHaveBeenLastCalledWith(VISITS, 'db-handle');
    expect(latest()).toEqual([PRIYA]);

    const none: Visit[] = [];
    mockRead.mockReturnValue([]);
    mockVisits.mockReturnValue(none);
    rerender(<Probe />);

    expect(mockRead).toHaveBeenCalledTimes(2);
    expect(mockRead).toHaveBeenLastCalledWith(none, 'db-handle');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(latest()).toEqual([]);
  });

  it('is empty when the read throws, and logs the error only', () => {
    const failure = new Error('database is locked');
    mockRead.mockImplementation(() => {
      throw failure;
    });
    render(<Probe />);

    expect(latest()).toEqual([]);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('[EndShift] Patient read failed', failure);
  });

  // The name and ID (patient) and the bed (obs): the tables the visits read does not watch.
  it('watches exactly the obs and patient tables, and reads again when they change', () => {
    render(<Probe />);
    expect(mockOnTablesChanged).toHaveBeenCalledWith([obs, patient], expect.any(Function));

    mockRead.mockReturnValue([]);
    act(() => {
      tablesChanged();
    });

    expect(mockRead).toHaveBeenCalledTimes(2);
    expect(latest()).toEqual([]);
  });

  it('stops listening when it unmounts', () => {
    const { unmount } = render(<Probe />);

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
