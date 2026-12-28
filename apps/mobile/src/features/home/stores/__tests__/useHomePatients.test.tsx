import { act, render } from '@testing-library/react-native';
import { useRiskScore } from '@/core/config/published';
import { onTablesChanged } from '@/core/db';
import { obs, patient, type Visit } from '@/core/db/schema';
import { useActiveVisits } from '@/core/session/activeVisits';
import { logger } from '@/core/utils/logger';
import { readHomePatients, type HomePatientRow } from '../../data/homePatients.repository';
import { useHomePatients } from '../useHomePatients';

// expo-sqlite cannot load under Node. The read has its own tests against a real database,
// and the visits read has its own tests in core.
jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle'), onTablesChanged: jest.fn() }));
jest.mock('@/core/session/activeVisits', () => ({ useActiveVisits: jest.fn() }));
// The resolved numbers come from the published-config store, which has its own tests.
jest.mock('@/core/config/published', () => ({ useRiskScore: jest.fn() }));
jest.mock('../../data/homePatients.repository', () => ({ readHomePatients: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockRead = readHomePatients as jest.MockedFunction<typeof readHomePatients>;
const mockVisits = useActiveVisits as jest.MockedFunction<typeof useActiveVisits>;
const mockOnTablesChanged = onTablesChanged as jest.MockedFunction<typeof onTablesChanged>;
const mockCutOffs = useRiskScore as jest.MockedFunction<typeof useRiskScore>;

const VISITS = [{ uuid: 'visit-1' }, { uuid: 'visit-2' }] as unknown as Visit[];
const ASHA: HomePatientRow = { id: 'visit-2', name: 'Asha Patil', bedNumber: '12' };
const PRIYA: HomePatientRow = { id: 'visit-1', name: 'Priya Jadhav', bedNumber: 'NA' };
// Not the base 3.5 and 0.5, so a read that ignores them is caught.
const CUT_OFFS = { highAbove: 4.5, mediumFrom: 1.5 } as unknown as ReturnType<typeof useRiskScore>;

const unsubscribe = jest.fn();
let tablesChanged: () => void = () => undefined;

let seen: (HomePatientRow[] | null)[] = [];

function Probe() {
  seen.push(useHomePatients());
  return null;
}

const latest = () => seen[seen.length - 1];

describe('useHomePatients', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
    mockVisits.mockReturnValue(VISITS);
    mockCutOffs.mockReturnValue(CUT_OFFS);
    mockRead.mockReturnValue([ASHA, PRIYA]);
    mockOnTablesChanged.mockImplementation((_tables, listener) => {
      tablesChanged = listener;
      return unsubscribe;
    });
  });

  it('reads the cards for the visits this nurse holds, with the risk numbers in use', () => {
    render(<Probe />);

    expect(mockRead).toHaveBeenCalledWith(VISITS, CUT_OFFS, 'db-handle');
    expect(latest()).toEqual([ASHA, PRIYA]);
  });

  // The visits are null until the database is ready: on a fresh login Home draws first.
  it('is null and reads nothing while the visits are not read yet', () => {
    mockVisits.mockReturnValue(null);
    render(<Probe />);

    expect(latest()).toBeNull();
    expect(mockRead).not.toHaveBeenCalled();
    expect(mockOnTablesChanged).not.toHaveBeenCalled();
  });

  it('is empty when the read throws, and logs the error only', () => {
    const failure = new Error('database is locked');
    mockRead.mockImplementation(() => {
      throw failure;
    });
    render(<Probe />);

    expect(latest()).toEqual([]);
    // Exactly two arguments: a card is patient data.
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('[HomePatients] Read failed', failure);
  });

  // A card's observations, the bed and the patient's name: tables the visits read does not watch.
  it('watches exactly the observation and patient tables', () => {
    render(<Probe />);

    expect(mockOnTablesChanged).toHaveBeenCalledWith([obs, patient], expect.any(Function));
  });

  it('reads again when one of those tables changes', () => {
    render(<Probe />);
    mockRead.mockReturnValue([PRIYA]);

    act(() => {
      tablesChanged();
    });

    expect(mockRead).toHaveBeenCalledTimes(2);
    expect(latest()).toEqual([PRIYA]);
  });

  // A visit, a card or the risk changing arrives as a new list from the visits read.
  it('reads again when the visits change, and stops the old listener', () => {
    const { rerender } = render(<Probe />);
    const next = [{ uuid: 'visit-3' }] as unknown as Visit[];
    mockVisits.mockReturnValue(next);

    rerender(<Probe />);

    expect(mockRead).toHaveBeenLastCalledWith(next, CUT_OFFS, 'db-handle');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  // A new config may move the cut-offs: the order is worked out again.
  it('reads again when the risk numbers in use change', () => {
    const { rerender } = render(<Probe />);
    const moved = { highAbove: 5, mediumFrom: 2 } as unknown as ReturnType<typeof useRiskScore>;
    mockCutOffs.mockReturnValue(moved);

    rerender(<Probe />);

    expect(mockRead).toHaveBeenLastCalledWith(VISITS, moved, 'db-handle');
  });

  it('stops listening when it unmounts', () => {
    const { unmount } = render(<Probe />);

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
