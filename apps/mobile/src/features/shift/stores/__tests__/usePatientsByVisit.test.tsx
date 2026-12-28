import { render } from '@testing-library/react-native';
import { logger } from '@/core/utils/logger';
import { readPatientsByVisit, type ShiftPatient } from '../../data/shift.repository';
import { usePatientsByVisit } from '../usePatientsByVisit';

jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle') }));
jest.mock('../../data/shift.repository', () => ({ readPatientsByVisit: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockRead = readPatientsByVisit as jest.MockedFunction<typeof readPatientsByVisit>;

const PRIYA: ShiftPatient = { id: 'visit-1', name: 'Priya Jadhav' };

let visitUuids: string[] = ['visit-1'];
let seen: ShiftPatient[][] = [];

function Probe() {
  seen.push(usePatientsByVisit(visitUuids));
  return null;
}

const latest = () => seen[seen.length - 1];

describe('usePatientsByVisit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
    visitUuids = ['visit-1'];
    mockRead.mockReturnValue([PRIYA]);
  });

  it('reads the picked visits back from the database', () => {
    render(<Probe />);

    expect(mockRead).toHaveBeenCalledWith(['visit-1'], 'db-handle');
    expect(latest()).toEqual([PRIYA]);
  });

  it('reads nothing back from an empty pick', () => {
    visitUuids = [];
    render(<Probe />);

    expect(mockRead).toHaveBeenCalledWith([], 'db-handle');
  });

  // The route hands a new array on every render; only new uuids mean a new read.
  it('reads again only when the uuids change', () => {
    const { rerender } = render(<Probe />);

    visitUuids = ['visit-1'];
    rerender(<Probe />);
    expect(mockRead).toHaveBeenCalledTimes(1);

    visitUuids = ['visit-1', 'visit-2'];
    rerender(<Probe />);
    expect(mockRead).toHaveBeenCalledTimes(2);
    expect(mockRead).toHaveBeenLastCalledWith(['visit-1', 'visit-2'], 'db-handle');
  });

  it('is empty when the read throws, and logs the error only', () => {
    const failure = new Error('database is locked');
    mockRead.mockImplementation(() => {
      throw failure;
    });
    render(<Probe />);

    expect(latest()).toEqual([]);
    expect(logger.error).toHaveBeenCalledWith('[EndShift] Picked patients read failed', failure);
  });
});
