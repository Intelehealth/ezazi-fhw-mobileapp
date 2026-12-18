import { createElement } from 'react';
import { render, screen } from '@testing-library/react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import {
  imageRecords,
  patient,
  patientAttribute,
  type ImageRecord,
  type Patient,
  type PatientAttribute,
} from '@/core/db/schema';
import { logger } from '@/core/utils/logger';

import { toRegisteredPatientSummary } from '../../data/patientSummary.repository';
import type { RegisteredPatientSummary } from '../../data/patientSummary.repository';
import { useRegisteredPatient, type RegisteredPatientState } from '../useRegisteredPatient';

/**
 * The hook in isolation: the three live queries and the mapper are mocked, so
 * what is under test is how the hook combines them and nothing else. The
 * mapper is pinned by the repository's own tests, against a real database.
 *
 * `@/core/db` is mocked because importing it for real opens expo-sqlite, which
 * cannot load under Node — and because `getDb()` is called during render, the
 * query object it builds has to be chainable. It carries the table it was
 * built from, so the live-query mock can tell the three reads apart.
 */

jest.mock('../../data/patientSummary.repository', () => ({
  toRegisteredPatientSummary: jest.fn(),
}));

jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: jest.fn(),
}));

jest.mock('@/core/db', () => ({
  getDb: () => ({
    select: () => ({ from: (table: unknown) => ({ where: () => ({ table }) }) }),
  }),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

const mockMapper = toRegisteredPatientSummary as jest.MockedFunction<
  typeof toRegisteredPatientSummary
>;
const mockLiveQuery = useLiveQuery as jest.Mock;

const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

const SUMMARY: RegisteredPatientSummary = {
  name: 'Asha Patil',
  photoPath: null,
  photoVersion: null,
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

// Only the columns a case looks at. The mapper is mocked, so nothing reads
// the rest.
const ROW = { uuid: PATIENT_UUID, first_name: 'Asha', openmrs_id: null } as unknown as Patient;
const ATTRIBUTES = [{ uuid: 'attr-1', value: '9123456780' }] as unknown as PatientAttribute[];
const IMAGE = { uuid: PATIENT_UUID, image_path: '/img.jpg' } as unknown as ImageRecord;

/** What one live query reports. */
interface LiveResult {
  data: unknown[];
  error: Error | undefined;
  updatedAt: Date | undefined;
}

const answered = (data: unknown[]): LiveResult => ({
  data,
  error: undefined,
  updatedAt: new Date(),
});

/**
 * Sets what each of the three live reads reports, chosen by the table the
 * query was built from.
 */
function live(results: { rows?: LiveResult; attributes?: LiveResult; images?: LiveResult }) {
  const byTable = new Map<unknown, LiveResult>([
    [patient, results.rows ?? answered([ROW])],
    [patientAttribute, results.attributes ?? answered(ATTRIBUTES)],
    [imageRecords, results.images ?? answered([IMAGE])],
  ]);
  mockLiveQuery.mockImplementation((query: { table: unknown }) => byTable.get(query.table));
}

/** Every frame the hook renders, in order. */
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
    mockMapper.mockReturnValue(SUMMARY);
    live({});
  });

  it('is loading until all three reads have answered', () => {
    // useLiveQuery leaves updatedAt unset until its first result.
    live({ attributes: { data: [], error: undefined, updatedAt: undefined } });

    renderHook();

    expect(latest()).toEqual({ status: 'loading' });
  });

  it('is ready with the summary once all three have answered', () => {
    renderHook();

    expect(mockMapper).toHaveBeenCalledWith(ROW, ATTRIBUTES, IMAGE);
    expect(latest()).toEqual({
      status: 'ready',
      patient: SUMMARY,
      patientId: null,
      creatorUuid: null,
    });
  });

  it('passes no image when there is no image record', () => {
    live({ images: answered([]) });

    renderHook();

    expect(mockMapper).toHaveBeenCalledWith(ROW, ATTRIBUTES, null);
  });

  it('is ready with no patient when there is no row', () => {
    live({ rows: answered([]) });

    renderHook();

    // Ready, not an error state. The screen keeps its dashes.
    expect(latest()).toEqual({
      status: 'ready',
      patient: null,
      patientId: null,
      creatorUuid: null,
    });
    expect(mockMapper).not.toHaveBeenCalled();
  });

  it('shows a change as soon as a read re-runs', () => {
    renderHook();

    // An edit saves: the patient read re-runs with the new row.
    const edited = { ...ROW, first_name: 'Meera' } as Patient;
    const editedSummary = { ...SUMMARY, name: 'Meera Patil' };
    mockMapper.mockReturnValue(editedSummary);
    live({ rows: answered([edited]) });
    screen.rerender(createElement(Probe, { uuid: PATIENT_UUID }));

    expect(mockMapper).toHaveBeenLastCalledWith(edited, ATTRIBUTES, IMAGE);
    expect(latest()).toMatchObject({ status: 'ready', patient: editedSummary });
  });

  describe('the patient id', () => {
    it('reports the openmrs_id from the patient row', () => {
      live({ rows: answered([{ ...ROW, openmrs_id: 'EZ-00412' }]) });

      renderHook();

      expect(latest()).toMatchObject({ status: 'ready', patientId: 'EZ-00412' });
    });

    it('is null while it is unset', () => {
      // Nothing writes openmrs_id until the push orchestrator lands, so this is
      // what the screen sees today.
      renderHook();

      expect(latest()).toMatchObject({ status: 'ready', patientId: null });
    });
  });

  describe('who registered her', () => {
    it('reports the creatoruuid from the patient row', () => {
      live({ rows: answered([{ ...ROW, creatoruuid: 'nurse-1' }]) });

      renderHook();

      expect(latest()).toMatchObject({ status: 'ready', creatorUuid: 'nurse-1' });
    });

    it('is null when the row has none', () => {
      renderHook();

      expect(latest()).toMatchObject({ status: 'ready', creatorUuid: null });
    });
  });

  it('lands on ready with no patient when a read fails, and logs the error only', () => {
    const failure = new Error('database is locked');
    live({ attributes: { data: [], error: failure, updatedAt: undefined } });

    renderHook();

    expect(latest()).toEqual({
      status: 'ready',
      patient: null,
      patientId: null,
      creatorUuid: null,
    });
    // Exactly two arguments. Everything on the row is patient data, so a third
    // one is how it would leak into a log.
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('[PatientSummary] Load failed', failure);
  });
});
