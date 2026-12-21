import { createElement } from 'react';
import { act, render } from '@testing-library/react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getDb } from '@/core/db';
import { visitRepo } from '@/core/db/repositories';
import { logger } from '@/core/utils/logger';
import { findOpenVisitUuid, useOpenVisitUuid } from '../openVisit';

// expo-sqlite cannot load under Node. The repository has its own tests (visit.test.ts).
jest.mock('@/core/db', () => ({ getDb: jest.fn() }));
jest.mock('@/core/db/repositories', () => ({ visitRepo: { findActiveVisitUuid: jest.fn() } }));
// The real hook needs a navigator; the test runs the focus callback itself.
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn() } }));

const mockGetDb = getDb as jest.MockedFunction<typeof getDb>;
const mockFind = visitRepo.findActiveVisitUuid as jest.MockedFunction<
  typeof visitRepo.findActiveVisitUuid
>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const DB = { name: 'the open database' } as unknown as ReturnType<typeof getDb>;

const mockFocusEffect = useFocusEffect as jest.MockedFunction<typeof useFocusEffect>;

let seen: (string | null)[] = [];

function Probe() {
  seen.push(useOpenVisitUuid(PATIENT_UUID));
  return null;
}

/** Runs the latest focus callback, as React Navigation does when the screen comes into view. */
function focus() {
  const calls = mockFocusEffect.mock.calls;
  const effect = calls[calls.length - 1][0];
  act(() => {
    effect();
  });
}

describe('findOpenVisitUuid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetDb.mockReturnValue(DB);
  });

  it("gives her open visit's uuid, read through the open database", () => {
    mockFind.mockReturnValue('visit-1');

    expect(findOpenVisitUuid(PATIENT_UUID)).toBe('visit-1');
    expect(mockFind).toHaveBeenCalledWith(PATIENT_UUID, DB);
  });

  it('gives null when she has none', () => {
    mockFind.mockReturnValue(null);

    expect(findOpenVisitUuid(PATIENT_UUID)).toBeNull();
  });

  it('reads again on every call: nothing is kept between taps', () => {
    mockFind.mockReturnValueOnce(null).mockReturnValueOnce('visit-1');

    expect(findOpenVisitUuid(PATIENT_UUID)).toBeNull();
    expect(findOpenVisitUuid(PATIENT_UUID)).toBe('visit-1');
    expect(mockGetDb).toHaveBeenCalledTimes(2);
  });
});

describe('useOpenVisitUuid', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetDb.mockReturnValue(DB);
    seen = [];
  });

  it('reads her open visit before the first draw, so the label never starts wrong', () => {
    mockFind.mockReturnValue('visit-1');
    render(createElement(Probe));

    expect(seen[0]).toBe('visit-1');
    expect(mockFind).toHaveBeenCalledWith(PATIENT_UUID, DB);
  });

  it('reads her open visit when the screen comes into view', () => {
    mockFind.mockReturnValueOnce(null).mockReturnValue('visit-1');
    render(createElement(Probe));
    expect(seen[0]).toBeNull();

    focus();

    expect(seen[seen.length - 1]).toBe('visit-1');
    expect(mockFind).toHaveBeenCalledWith(PATIENT_UUID, DB);
  });

  it('reads again each time the screen comes back into view', () => {
    mockFind.mockReturnValueOnce(null).mockReturnValueOnce(null).mockReturnValueOnce('visit-1');
    render(createElement(Probe));

    focus();
    expect(seen[seen.length - 1]).toBeNull();

    focus();
    expect(seen[seen.length - 1]).toBe('visit-1');
    expect(mockFind).toHaveBeenCalledTimes(3); // the first draw, then each focus
  });

  it('counts a failed read as no open visit, and logs the error only', () => {
    const failure = new Error('database is locked');
    mockFind.mockImplementation(() => {
      throw failure;
    });
    render(createElement(Probe));
    expect(seen[0]).toBeNull();

    focus();

    expect(seen[seen.length - 1]).toBeNull();
    expect(logger.error).toHaveBeenCalledTimes(2); // the first draw, then the focus
    expect(logger.error).toHaveBeenCalledWith('[OpenVisit] Read failed', failure);
  });
});
