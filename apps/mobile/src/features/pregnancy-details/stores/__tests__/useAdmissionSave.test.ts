import { act, renderHook } from '@testing-library/react-native';

import { logger } from '@/core/utils/logger';

import { saveAdmission } from '../../data/pregnancyDetails.repository';
import { EMPTY_PREGNANCY_DETAILS_FORM } from '../../domain/pregnancyDetailsForm.schema';
import { useAdmissionSave, type AdmissionSaveResult } from '../useAdmissionSave';

jest.mock('../../data/pregnancyDetails.repository', () => ({ saveAdmission: jest.fn() }));

jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockSave = saveAdmission as jest.MockedFunction<typeof saveAdmission>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const FORM = EMPTY_PREGNANCY_DETAILS_FORM;

/** A save that finishes only when the test says so. */
function pendingSave() {
  let finish!: (visitUuid: string) => void;
  mockSave.mockReturnValue(
    new Promise<string>((resolve) => {
      finish = resolve;
    }),
  );
  return (visitUuid: string) => finish(visitUuid);
}

describe('useAdmissionSave', () => {
  beforeEach(() => jest.clearAllMocks());

  it('saves and gives the visit uuid', async () => {
    mockSave.mockResolvedValue('visit-1');
    const { result } = renderHook(() => useAdmissionSave());

    let outcome: AdmissionSaveResult | undefined;
    await act(async () => {
      outcome = await result.current.save(PATIENT_UUID, FORM);
    });

    expect(mockSave).toHaveBeenCalledWith(PATIENT_UUID, FORM);
    expect(outcome).toEqual({ ok: true, visitUuid: 'visit-1' });
  });

  it('is saving from the tap on, and stays so after a save that worked', async () => {
    const finish = pendingSave();
    const { result } = renderHook(() => useAdmissionSave());
    expect(result.current.isSaving).toBe(false);

    let saving!: Promise<AdmissionSaveResult>;
    act(() => {
      saving = result.current.save(PATIENT_UUID, FORM);
    });
    expect(result.current.isSaving).toBe(true);

    await act(async () => {
      finish('visit-1');
      await saving;
    });
    // The legacy keeps the button off until the screen leaves.
    expect(result.current.isSaving).toBe(true);
  });

  it('answers busy to a second tap, during and after a save that worked', async () => {
    const finish = pendingSave();
    const { result } = renderHook(() => useAdmissionSave());

    let first!: Promise<AdmissionSaveResult>;
    let second!: Promise<AdmissionSaveResult>;
    act(() => {
      first = result.current.save(PATIENT_UUID, FORM);
      second = result.current.save(PATIENT_UUID, FORM);
    });
    await expect(second).resolves.toEqual({ ok: false, reason: 'busy' });

    await act(async () => {
      finish('visit-1');
      await first;
    });
    await expect(result.current.save(PATIENT_UUID, FORM)).resolves.toEqual({
      ok: false,
      reason: 'busy',
    });
    expect(mockSave).toHaveBeenCalledTimes(1);
  });

  it('gives failed, logs only the error, and lets the user try again', async () => {
    const failure = new Error('database is locked');
    mockSave.mockRejectedValueOnce(failure).mockResolvedValueOnce('visit-1');
    const { result } = renderHook(() => useAdmissionSave());

    let outcome: AdmissionSaveResult | undefined;
    await act(async () => {
      outcome = await result.current.save(PATIENT_UUID, FORM);
    });
    expect(outcome).toEqual({ ok: false, reason: 'failed' });
    expect(result.current.isSaving).toBe(false);
    expect(logger.error).toHaveBeenCalledWith('[PregnancyDetails] Save failed', failure);

    await act(async () => {
      outcome = await result.current.save(PATIENT_UUID, FORM);
    });
    expect(outcome).toEqual({ ok: true, visitUuid: 'visit-1' });
    expect(mockSave).toHaveBeenCalledTimes(2);
  });
});
