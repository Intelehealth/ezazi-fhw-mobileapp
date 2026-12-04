import { createElement } from 'react';
import { render, screen } from '@testing-library/react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { logger } from '@/core/utils/logger';

import { loadRegisteredPatient } from '../../data/patientSummary.repository';
import type { RegisteredPatientSummary } from '../../data/patientSummary.repository';
import { useRegisteredPatient, type RegisteredPatientState } from '../useRegisteredPatient';

/**
 * The hook in isolation: the repository and the live query are both mocked, so
 * what is under test is the state machine and nothing else.
 *
 * `@/core/db` is mocked because importing it for real opens expo-sqlite, which
 * cannot load under Node — and because `getDb()` is called during render, the
 * query object it builds has to be chainable rather than merely present.
 */

jest.mock('../../data/patientSummary.repository', () => ({
  loadRegisteredPatient: jest.fn(),
}));

jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: jest.fn(),
}));

jest.mock('@/core/db', () => ({
  getDb: () => ({
    select: () => ({ from: () => ({ where: () => ({}) }) }),
  }),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

const mockLoad = loadRegisteredPatient as jest.MockedFunction<typeof loadRegisteredPatient>;
const mockLiveQuery = useLiveQuery as jest.Mock;

const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

const SUMMARY: RegisteredPatientSummary = {
  name: 'Asha Patil',
  photoPath: null,
  gender: 'Female',
  dateOfBirth: '28 Apr 1998',
  age: '28',
  mobileNumber: '9876543210',
  alternateMobileNumber: '',
  country: 'India',
  state: 'Maharashtra',
  district: 'Pune',
  village: 'Sinnar',
  postalCode: '411038',
  fullAddress: '12 Market Road, Sinnar, Pune, Maharashtra, 411038',
};

/**
 * Every frame the hook renders, in order. The first one is the point: the
 * effect has not run yet when React paints it, so `loading` is a real frame
 * and not a theoretical one.
 */
let frames: RegisteredPatientState[] = [];

function Probe({ uuid }: { uuid: string }) {
  frames.push(useRegisteredPatient(uuid));
  return null;
}

const renderHook = (uuid = PATIENT_UUID) => render(createElement(Probe, { uuid }));
const latest = () => frames[frames.length - 1];

describe('useRegisteredPatient', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    frames = [];
    mockLiveQuery.mockReturnValue({ data: [{ openmrsId: null }] });
  });

  // 1 -------------------------------------------------------------------------

  it('is loading on the first frame, before the effect runs', () => {
    mockLoad.mockReturnValue(SUMMARY);

    renderHook();

    expect(frames[0]).toEqual({ status: 'loading' });
  });

  // 2 -------------------------------------------------------------------------

  it('is ready with the row once the effect has run', () => {
    mockLoad.mockReturnValue(SUMMARY);

    renderHook();

    expect(latest()).toEqual({ status: 'ready', patient: SUMMARY, patientId: null });
    expect(mockLoad).toHaveBeenCalledWith(PATIENT_UUID);
  });

  // 3 -------------------------------------------------------------------------

  it('is ready with no row when the read finds nothing', () => {
    mockLoad.mockReturnValue(null);

    renderHook();

    // Ready, not an error state. The screen keeps its dashes.
    expect(latest()).toEqual({ status: 'ready', patient: null, patientId: null });
  });

  // 4 -------------------------------------------------------------------------

  describe('when the read throws', () => {
    it('lands on the same ready state, with no row', () => {
      mockLoad.mockImplementation(() => {
        throw new Error('database is locked');
      });

      renderHook();

      expect(latest()).toEqual({ status: 'ready', patient: null, patientId: null });
    });

    it('logs the error and nothing else — never the row', () => {
      const failure = new Error('database is locked');
      mockLoad.mockImplementation(() => {
        throw failure;
      });

      renderHook();

      // Exactly two arguments. Everything on the row is patient data, so a
      // third one is how it would leak into a log.
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledWith('[PatientSummary] Load failed', failure);
    });
  });

  // 5 -------------------------------------------------------------------------

  it('reports no patient id while openmrs_id is null', () => {
    mockLoad.mockReturnValue(SUMMARY);
    mockLiveQuery.mockReturnValue({ data: [{ openmrsId: null }] });

    renderHook();

    // Nothing writes openmrs_id until the push orchestrator lands, so this is
    // what the screen sees today.
    expect(latest()).toMatchObject({ status: 'ready', patientId: null });
  });

  // 6 -------------------------------------------------------------------------

  it('picks up an openmrs_id the live query emits, and changes nothing else', () => {
    mockLoad.mockReturnValue(SUMMARY);

    renderHook();
    const before = latest();

    // The push lands: the live query re-fires with the server's id.
    mockLiveQuery.mockReturnValue({ data: [{ openmrsId: 'EZ-00412' }] });
    screen.rerender(createElement(Probe, { uuid: PATIENT_UUID }));

    expect(latest()).toEqual({ status: 'ready', patient: SUMMARY, patientId: 'EZ-00412' });
    expect(before).toMatchObject({ patientId: null });
    // One read, not two: the twelve display fields did not go back to the
    // database for this.
    expect(mockLoad).toHaveBeenCalledTimes(1);
  });
});
