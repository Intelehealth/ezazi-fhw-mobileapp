import { renderHook, waitFor } from '@testing-library/react-native';

import { logger } from '@/core/utils/logger';

import { listFacilityDoctors } from '../../data/pregnancyDetails.repository';
import { useFacilityDoctors, type ProviderSummary } from '../useFacilityDoctors';

jest.mock('../../data/pregnancyDetails.repository', () => ({ listFacilityDoctors: jest.fn() }));

jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockList = listFacilityDoctors as jest.MockedFunction<typeof listFacilityDoctors>;

const DOCTOR: ProviderSummary = {
  uuid: 'p-1',
  identifier: null,
  given_name: 'Asha',
  family_name: 'Rao',
  role: 'Organizational: Doctor',
  useruuid: 'u-1',
};

describe('useFacilityDoctors', () => {
  beforeEach(() => jest.clearAllMocks());

  it('is empty at first, then gives the doctors once read', async () => {
    mockList.mockResolvedValue([DOCTOR]);

    const { result } = renderHook(() => useFacilityDoctors());

    expect(result.current).toEqual([]);
    await waitFor(() => expect(result.current).toEqual([DOCTOR]));
  });

  it('reads once, however often the screen re-renders', async () => {
    mockList.mockResolvedValue([DOCTOR]);

    const { result, rerender } = renderHook(() => useFacilityDoctors());
    rerender({});
    rerender({});

    await waitFor(() => expect(result.current).toEqual([DOCTOR]));
    expect(mockList).toHaveBeenCalledTimes(1);
  });

  it('stays empty and logs only the error when the read fails', async () => {
    const failure = new Error('database is locked');
    mockList.mockRejectedValue(failure);

    const { result } = renderHook(() => useFacilityDoctors());

    await waitFor(() => expect(logger.error).toHaveBeenCalledTimes(1));
    // Exactly two arguments: nothing else may reach a log.
    expect(logger.error).toHaveBeenCalledWith('[PregnancyDetails] Doctor list failed', failure);
    expect(result.current).toEqual([]);
  });
});
