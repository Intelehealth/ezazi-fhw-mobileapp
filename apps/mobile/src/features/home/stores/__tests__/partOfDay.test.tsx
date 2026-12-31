import { act, render } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { nowMs } from '@/core/utils/datetime';
import { partOfDayAt, usePartOfDay, type PartOfDay } from '../partOfDay';

// The real hook needs a navigator; the test runs the focus callback itself.
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('@/core/utils/datetime', () => ({ nowMs: jest.fn() }));

const mockFocusEffect = useFocusEffect as jest.MockedFunction<typeof useFocusEffect>;
const mockNow = nowMs as jest.MockedFunction<typeof nowMs>;

/** A local time on one day, as the phone's clock gives it. */
const at = (hour: number, minute = 0): number => new Date(2026, 11, 27, hour, minute).getTime();

let seen: PartOfDay[] = [];

function Probe() {
  seen.push(usePartOfDay());
  return null;
}

/** Runs the latest focus callback, as React Navigation does when Home comes into view. */
function focus() {
  const latest = mockFocusEffect.mock.calls[mockFocusEffect.mock.calls.length - 1];
  if (!latest) throw new Error('No focus callback was registered');
  act(() => {
    latest[0]();
  });
}

describe('partOfDayAt', () => {
  it.each([
    [0, 0, 'evening'],
    [4, 59, 'evening'],
    [5, 0, 'morning'],
    [11, 59, 'morning'],
    [12, 0, 'afternoon'],
    [16, 59, 'afternoon'],
    [17, 0, 'evening'],
    [23, 59, 'evening'],
  ] as const)('gives %i:%i as %s', (hour, minute, expected) => {
    expect(partOfDayAt(at(hour, minute))).toBe(expected);
  });

  // CI runs in UTC, where the local and UTC hours are the same, so the local hour is set here.
  it('reads the local hour, not the UTC one', () => {
    const localHour = jest.spyOn(Date.prototype, 'getHours').mockReturnValue(20);

    expect(partOfDayAt(Date.UTC(2026, 11, 27, 6, 0))).toBe('evening');
    localHour.mockRestore();
  });
});

describe('usePartOfDay', () => {
  let appStateListener: ((state: AppStateStatus) => void) | null = null;
  const removeListener = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    seen = [];
    appStateListener = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener as (state: AppStateStatus) => void;
      return { remove: removeListener } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('works out the part of day before the first draw', () => {
    mockNow.mockReturnValue(at(20));
    render(<Probe />);

    expect(seen[0]).toBe('evening');
  });

  // Home stays mounted the whole shift.
  it('works it out again each time Home comes into view', () => {
    mockNow.mockReturnValue(at(11, 30));
    render(<Probe />);

    mockNow.mockReturnValue(at(12, 30));
    focus();

    expect(seen[seen.length - 1]).toBe('afternoon');
  });

  it('works it out again when the app comes back to the front', () => {
    mockNow.mockReturnValue(at(16, 30));
    render(<Probe />);

    mockNow.mockReturnValue(at(17, 30));
    act(() => {
      appStateListener?.('active');
    });

    expect(seen[seen.length - 1]).toBe('evening');
  });

  it('keeps the part of day when the app goes to the background', () => {
    mockNow.mockReturnValue(at(16, 30));
    render(<Probe />);

    mockNow.mockReturnValue(at(17, 30));
    act(() => {
      appStateListener?.('background');
    });

    expect(seen[seen.length - 1]).toBe('afternoon');
  });

  it('stops listening to the app state when Home unmounts', () => {
    mockNow.mockReturnValue(at(9));
    const { unmount } = render(<Probe />);

    unmount();

    expect(removeListener).toHaveBeenCalledTimes(1);
  });
});
