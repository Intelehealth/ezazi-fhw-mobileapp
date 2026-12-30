import { AppState, type AppStateStatus } from 'react-native';
import { isExactAlarmAllowed as checkInModule, openExactAlarmSettings } from '@/core/services/notifications';
import { logger } from '@/core/utils/logger';
import { askForExactAlarms, isExactAlarmAllowed } from '../monitorAccess';
import { MONITOR_SETTINGS_OPEN_TIMEOUT_MS } from '../constants';

jest.mock('@/core/services/notifications', () => ({
  isExactAlarmAllowed: jest.fn(),
  openExactAlarmSettings: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const allowed = (value: boolean) => (checkInModule as jest.Mock).mockResolvedValue(value);

let appStateListener: ((state: AppStateStatus) => void) | null = null;
const removeListener = jest.fn();
const flush = () => new Promise<void>((resolve) => jest.requireActual<typeof globalThis>('timers').setImmediate(resolve));

/** The splash-time trip to "Alarms & reminders" that never blocks the app; the check is the notifications module's. */
describe('monitorAccess', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    appStateListener = null;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      appStateListener = listener as (state: AppStateStatus) => void;
      return { remove: removeListener } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
  });

  afterEach(() => jest.useRealTimers());

  it("re-exports the notifications module's exact-alarm check, for the splash screen", () => {
    expect(isExactAlarmAllowed).toBe(checkInModule);
  });

  it('does nothing when exact alarms are already allowed', async () => {
    allowed(true);
    await askForExactAlarms();
    expect(openExactAlarmSettings).not.toHaveBeenCalled();
  });

  it('opens the settings page and resolves once the user is back in the app', async () => {
    allowed(false);
    let done = false;
    void askForExactAlarms().then(() => (done = true));
    await flush();

    expect(openExactAlarmSettings).toHaveBeenCalledTimes(1);
    appStateListener?.('background');
    jest.advanceTimersByTime(MONITOR_SETTINGS_OPEN_TIMEOUT_MS * 10);
    await flush();
    expect(done).toBe(false);

    appStateListener?.('active');
    await flush();
    expect(done).toBe(true);
    expect(removeListener).toHaveBeenCalled();
  });

  it('goes on when the settings page never opened', async () => {
    allowed(false);
    let done = false;
    void askForExactAlarms().then(() => (done = true));
    await flush();

    jest.advanceTimersByTime(MONITOR_SETTINGS_OPEN_TIMEOUT_MS);
    await flush();
    expect(done).toBe(true);
  });

  it('never rejects: a failed check or a failed open is logged and the app goes on', async () => {
    (checkInModule as jest.Mock).mockRejectedValueOnce(new Error('no module'));
    await expect(askForExactAlarms()).resolves.toBeUndefined();

    allowed(false);
    (openExactAlarmSettings as jest.Mock).mockRejectedValueOnce(new Error('no activity'));
    await expect(askForExactAlarms()).resolves.toBeUndefined();
    expect(removeListener).toHaveBeenCalled();
    expect(logger.error).toHaveBeenCalledTimes(2);
  });
});
