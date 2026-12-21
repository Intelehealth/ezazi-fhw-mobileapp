import { renderHook } from '@testing-library/react-native';

import { logger } from '@/core/utils/logger';

import { readDateOfBirth } from '../../data/pregnancyDetails.repository';
import { usePatientDateOfBirth } from '../usePatientDateOfBirth';

jest.mock('../../data/pregnancyDetails.repository', () => ({ readDateOfBirth: jest.fn() }));

jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockRead = readDateOfBirth as jest.MockedFunction<typeof readDateOfBirth>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const OTHER_PATIENT_UUID = '0b1c2d3e-4f50-4a61-8b72-9c83d4e5f601';

const renderFor = (uuid: string) =>
  renderHook(({ patientUuid }) => usePatientDateOfBirth(patientUuid), {
    initialProps: { patientUuid: uuid },
  });

describe('usePatientDateOfBirth', () => {
  beforeEach(() => jest.clearAllMocks());

  it("gives the patient's stored date of birth", () => {
    mockRead.mockReturnValue('1998-04-28');

    const { result } = renderFor(PATIENT_UUID);

    expect(mockRead).toHaveBeenCalledWith(PATIENT_UUID);
    expect(result.current).toBe('1998-04-28');
  });

  it('gives null when none is stored', () => {
    mockRead.mockReturnValue(null);

    expect(renderFor(PATIENT_UUID).result.current).toBeNull();
  });

  it('reads once per patient, not on every render', () => {
    mockRead.mockReturnValue('1998-04-28');

    const { rerender } = renderFor(PATIENT_UUID);
    rerender({ patientUuid: PATIENT_UUID });
    expect(mockRead).toHaveBeenCalledTimes(1);

    rerender({ patientUuid: OTHER_PATIENT_UUID });
    expect(mockRead).toHaveBeenCalledTimes(2);
    expect(mockRead).toHaveBeenLastCalledWith(OTHER_PATIENT_UUID);
  });

  it('gives null and logs only the error when the read throws', () => {
    const failure = new Error('database is locked');
    mockRead.mockImplementation(() => {
      throw failure;
    });

    expect(renderFor(PATIENT_UUID).result.current).toBeNull();
    expect(logger.error).toHaveBeenCalledWith(
      '[PregnancyDetails] Date of birth read failed',
      failure,
    );
  });
});
