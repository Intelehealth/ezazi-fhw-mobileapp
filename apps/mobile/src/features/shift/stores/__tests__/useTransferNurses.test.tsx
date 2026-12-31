import { act, render } from '@testing-library/react-native';
import { logger } from '@/core/utils/logger';
import { listTransferNurses, type ShiftNurse } from '../../data/shift.repository';
import { useTransferNurses } from '../useTransferNurses';

jest.mock('../../data/shift.repository', () => ({ listTransferNurses: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockList = listTransferNurses as jest.MockedFunction<typeof listTransferNurses>;

const ASHA: ShiftNurse = { id: 'provider-asha', name: 'Asha Thapa', userUuid: 'user-asha' };

let seen: ShiftNurse[][] = [];

function Probe() {
  seen.push(useTransferNurses());
  return null;
}

const latest = () => seen[seen.length - 1];

describe('useTransferNurses', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
  });

  it('is empty until the nurses are read, then lists them', async () => {
    mockList.mockResolvedValue([ASHA]);
    render(<Probe />);
    expect(latest()).toEqual([]);

    // A macrotask: every microtask (the read, its then or catch) has run by then.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mockList).toHaveBeenCalledTimes(1);
    expect(latest()).toEqual([ASHA]);
  });

  it('stays empty when the read fails, and logs the error only', async () => {
    const failure = new Error('database is locked');
    mockList.mockRejectedValue(failure);
    render(<Probe />);

    // A macrotask: every microtask (the read, its then or catch) has run by then.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(latest()).toEqual([]);
    expect(logger.error).toHaveBeenCalledWith('[EndShift] Nurse list failed', failure);
  });
});
