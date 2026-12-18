import { createElement } from 'react';
import { act, render } from '@testing-library/react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { addDatabaseChangeListener } from 'expo-sqlite';

import { visitRepo } from '@/core/db/repositories';
import { patientAttribute, type Patient, type Visit } from '@/core/db/schema';
import { useAuthStore } from '@/core/session/auth.store';
import { logger } from '@/core/utils/logger';

import { toPatientListItem } from '../../data/patientList.repository';
import type { PatientListItem } from '../../domain/searchPatient.types';
import { useSearchPatientLists, type SearchPatientLists } from '../useSearchPatientLists';

/**
 * The hook in isolation: the live read and the mapper are mocked, so only how it
 * combines them is tested. `@/core/db` is mocked (expo-sqlite cannot load under
 * Node) with a chainable query, because getDb() runs during render.
 */

jest.mock('../../data/patientList.repository', () => ({
  toPatientListItem: jest.fn(),
}));

jest.mock('drizzle-orm/expo-sqlite', () => ({
  useLiveQuery: jest.fn(),
}));

// Each query remembers its table, so a test can answer the two live reads apart.
jest.mock('@/core/db', () => ({
  getDb: () => ({
    select: () => ({
      from: (table: unknown) => ({ where: () => ({ table, orderBy: () => ({ table }) }) }),
    }),
  }),
}));

const mockRemove = jest.fn();

jest.mock('expo-sqlite', () => ({
  addDatabaseChangeListener: jest.fn(() => ({ remove: mockRemove })),
}));

jest.mock('@/core/db/repositories', () => ({
  visitRepo: { findActiveVisitsByProvider: jest.fn() },
}));

// The hook reads one selector off the store. The real store would reach
// storage on import, which does not load under Node.
jest.mock('@/core/session/auth.store', () => ({
  useAuthStore: jest.fn(),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn(), info: jest.fn(), debug: jest.fn() },
}));

const mockMapper = toPatientListItem as jest.MockedFunction<typeof toPatientListItem>;
const mockLiveQuery = useLiveQuery as jest.Mock;
const mockAuthStore = useAuthStore as unknown as jest.Mock;
const mockActiveVisits = visitRepo.findActiveVisitsByProvider as jest.MockedFunction<
  typeof visitRepo.findActiveVisitsByProvider
>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PRIYA_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const MEERA_UUID = '91b2d4c7-5e8a-4f31-b06d-7c2a9e5f1834';

// Only the columns a case looks at. The mapper is mocked, so nothing reads
// the rest.
const PRIYA_ROW = { uuid: PRIYA_UUID, first_name: 'Priya' } as unknown as Patient;
const MEERA_ROW = { uuid: MEERA_UUID, first_name: 'Meera' } as unknown as Patient;

const PROVIDER_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const PRIYA_VISIT = { uuid: 'visit-1', patientuuid: PRIYA_UUID } as unknown as Visit;
const MEERA_VISIT = { uuid: 'visit-2', patientuuid: MEERA_UUID } as unknown as Visit;

const card = (row: Patient): PatientListItem => ({
  uuid: row.uuid,
  name: row.first_name ?? '',
  meta: 'N/A',
  search: { firstName: row.first_name ?? '', middleName: '', lastName: '', openmrsId: '' },
});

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

/** Sets what the patient read and the phone read report. */
function live(patients: LiveResult, phones: LiveResult = answered([])) {
  mockLiveQuery.mockImplementation((query: { table: unknown }) =>
    query.table === patientAttribute ? phones : patients,
  );
}

const phoneRow = (patientuuid: string, value: string) => ({ patientuuid, value });

/** Every frame the hook renders, in order. */
let frames: SearchPatientLists[] = [];

function Probe() {
  frames.push(useSearchPatientLists());
  return null;
}

const renderHook = () => render(createElement(Probe));
const latest = () => frames[frames.length - 1];

describe('useSearchPatientLists', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    frames = [];
    mockMapper.mockImplementation((row: Patient) => card(row));
    live(answered([PRIYA_ROW, MEERA_ROW]));
    mockAuthStore.mockImplementation((selector: (s: { userUuid: string | null }) => unknown) =>
      selector({ userUuid: PROVIDER_UUID }),
    );
    mockActiveVisits.mockReturnValue([]);
  });

  it('is loading until the read has answered', () => {
    // useLiveQuery leaves updatedAt unset until its first result.
    live({ data: [], error: undefined, updatedAt: undefined });

    renderHook();

    expect(latest()).toEqual({ status: 'loading' });
  });

  it('is ready with one card per patient row once the read has answered', () => {
    renderHook();

    expect(mockMapper).toHaveBeenCalledWith(PRIYA_ROW, null);
    expect(mockMapper).toHaveBeenCalledWith(MEERA_ROW, null);
    expect(latest()).toEqual({
      status: 'ready',
      all: [card(PRIYA_ROW), card(MEERA_ROW)],
      ongoing: [],
    });
  });

  describe('the phone', () => {
    it("passes each patient's phone to the mapper, null when there is none", () => {
      live(answered([PRIYA_ROW, MEERA_ROW]), answered([phoneRow(PRIYA_UUID, '9876543210')]));

      renderHook();

      expect(mockMapper).toHaveBeenCalledWith(PRIYA_ROW, '9876543210');
      expect(mockMapper).toHaveBeenCalledWith(MEERA_ROW, null);
    });

    it('takes the first row when a patient has two', () => {
      live(
        answered([PRIYA_ROW]),
        answered([phoneRow(PRIYA_UUID, '9876543210'), phoneRow(PRIYA_UUID, '9123456780')]),
      );

      renderHook();

      expect(mockMapper).toHaveBeenCalledWith(PRIYA_ROW, '9876543210');
    });

    it('is loading until the phone read has answered', () => {
      live(answered([PRIYA_ROW]), { data: [], error: undefined, updatedAt: undefined });

      renderHook();

      expect(latest()).toEqual({ status: 'loading' });
    });

    it('lands on ready with empty lists when the phone read fails, and logs it once', () => {
      const failure = new Error('database is locked');
      live(answered([PRIYA_ROW]), { data: [], error: failure, updatedAt: undefined });

      renderHook();

      expect(latest()).toEqual({ status: 'ready', all: [], ongoing: [] });
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledWith('[SearchPatient] Load failed', failure);
    });
  });

  describe('the ongoing list', () => {
    it('holds only the patients with an open visit, in visit order', () => {
      // Newest visit first, and that is the order the tab shows.
      mockActiveVisits.mockReturnValue([MEERA_VISIT, PRIYA_VISIT]);

      renderHook();

      expect(mockActiveVisits).toHaveBeenCalledWith(PROVIDER_UUID, expect.anything());
      expect(latest()).toMatchObject({
        status: 'ready',
        ongoing: [card(MEERA_ROW), card(PRIYA_ROW)],
      });
    });

    it('leaves out a visit whose patient is not in the patient table', () => {
      mockActiveVisits.mockReturnValue([PRIYA_VISIT]);
      live(answered([MEERA_ROW]));

      renderHook();

      expect(latest()).toMatchObject({ status: 'ready', ongoing: [] });
    });

    it('is empty with no logged-in provider, and reads no visits', () => {
      mockAuthStore.mockImplementation((selector: (s: { userUuid: string | null }) => unknown) =>
        selector({ userUuid: null }),
      );

      renderHook();

      expect(mockActiveVisits).not.toHaveBeenCalled();
      expect(latest()).toMatchObject({ status: 'ready', ongoing: [] });
    });

    it('is empty when the visit read throws, and logs the error only', () => {
      const failure = new Error('database is locked');
      mockActiveVisits.mockImplementation(() => {
        throw failure;
      });

      renderHook();

      expect(latest()).toMatchObject({ status: 'ready', ongoing: [] });
      expect(logger.error).toHaveBeenCalledWith('[SearchPatient] Ongoing read failed', failure);
    });
  });

  /**
   * "Open" and "held by" are subqueries on two other tables, which a live
   * query on tbl_visit alone would not see (tripwire 3). The hook listens to
   * the three tables the rule reads and runs the repository again.
   */
  describe('when a table the ongoing rule reads is written', () => {
    /** The listener the hook registered. */
    const changeListener = () =>
      (addDatabaseChangeListener as jest.Mock).mock.calls[0][0] as (e: {
        tableName: string;
      }) => void;

    it.each(['tbl_visit', 'tbl_encounter', 'tbl_visit_attribute'])(
      'reads the visits again after a write to %s',
      (tableName) => {
        renderHook();
        expect(mockActiveVisits).toHaveBeenCalledTimes(1);

        act(() => changeListener()({ tableName }));

        expect(mockActiveVisits).toHaveBeenCalledTimes(2);
      },
    );

    it('ignores a write to a table the rule does not read', () => {
      renderHook();

      act(() => changeListener()({ tableName: 'tbl_obs' }));

      expect(mockActiveVisits).toHaveBeenCalledTimes(1);
    });

    it('stops listening when the screen goes away', () => {
      const { unmount } = renderHook();

      unmount();

      expect(mockRemove).toHaveBeenCalledTimes(1);
    });
  });

  it('lands on ready with empty lists when the read fails, and logs the error only', () => {
    const failure = new Error('database is locked');
    live({ data: [], error: failure, updatedAt: undefined });

    renderHook();

    expect(latest()).toEqual({ status: 'ready', all: [], ongoing: [] });
    // Exactly two arguments. Everything on a row is patient data, so a third
    // one is how it would leak into a log.
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith('[SearchPatient] Load failed', failure);
  });
});
