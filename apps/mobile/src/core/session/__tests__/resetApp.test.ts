import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { deleteArchive } from '@/core/api/syncArchive.api';
import { teardownDb } from '@/core/db/teardown';
import { stopBatteryGuard } from '@/core/services/batteryGuard/batteryGuard';
import { stopBackboneAlerts, stopMonitorService } from '@/core/services/monitor';
import { deleteAllPhotos } from '@/core/services/photo';
import { secureStorage } from '@/core/services/storage/secure-storage';
import { useAuthStore } from '@/core/session/auth.store';
import { logger } from '@/core/utils/logger';
import { endProcess } from '../../../../modules/ezazi-native';

jest.mock('@react-native-async-storage/async-storage', () => ({ clear: jest.fn() }));
jest.mock('@/core/api/syncArchive.api', () => ({ deleteArchive: jest.fn() }));
jest.mock('@/core/db/teardown', () => ({ teardownDb: jest.fn() }));
jest.mock('@/core/services/batteryGuard/batteryGuard', () => ({ stopBatteryGuard: jest.fn() }));
jest.mock('@/core/services/monitor', () => ({
  stopBackboneAlerts: jest.fn(),
  stopMonitorService: jest.fn(),
}));
jest.mock('@/core/services/photo', () => ({ deleteAllPhotos: jest.fn() }));
jest.mock('@/core/services/storage/secure-storage', () => ({
  secureStorage: { get: jest.fn(), set: jest.fn(), remove: jest.fn(), clearSession: jest.fn(), clearAll: jest.fn() },
}));
jest.mock('@/core/session/dbBootstrap.store', () => ({
  useDbBootstrapStore: { getState: () => ({ reset: jest.fn() }) },
}));
jest.mock('@/core/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

import { resetApp } from '../resetApp';

/**
 * The property that matters: no single failure may leave the device half
 * wiped. A keystore still holding a working server credential after a reset
 * the user asked for is worse than either clean outcome.
 */

describe('resetApp', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (secureStorage.clearAll as jest.Mock).mockResolvedValue(undefined);
    (teardownDb as jest.Mock).mockResolvedValue(undefined);
    (AsyncStorage.clear as jest.Mock).mockResolvedValue(undefined);
    // The preset does not default to android, and this is an Android app.
    Platform.OS = 'android';
    useAuthStore.setState({ status: 'authenticated', userUuid: 'user-1', role: 'fhw' });
  });

  it('clears all three stores', async () => {
    await resetApp();

    expect(secureStorage.clearAll).toHaveBeenCalledTimes(1);
    expect(teardownDb).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.clear).toHaveBeenCalledTimes(1);
  });

  it('takes the keystore even when async storage refuses to clear', async () => {
    (AsyncStorage.clear as jest.Mock).mockRejectedValue(new Error('disk full'));

    await resetApp();

    expect(secureStorage.clearAll).toHaveBeenCalledTimes(1);
    expect(teardownDb).toHaveBeenCalledTimes(1);
  });

  it('clears the rest even when the database will not go', async () => {
    (teardownDb as jest.Mock).mockRejectedValue(new Error('locked'));

    await resetApp();

    expect(secureStorage.clearAll).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.clear).toHaveBeenCalledTimes(1);
  });

  it('does not reject when a store fails', async () => {
    (secureStorage.clearAll as jest.Mock).mockRejectedValue(new Error('keystore locked'));

    await expect(resetApp()).resolves.toBeUndefined();
  });

  it('leaves the app needing setup, not login', async () => {
    // The setup keys are gone, so the device is no longer set up. Only
    // observable where the process does not end.
    await resetApp();

    expect(useAuthStore.getState()).toMatchObject({
      status: 'needsSetup',
      userUuid: null,
      role: null,
    });
  });

  it('ends the process on Android', async () => {
    await resetApp();

    expect(endProcess).toHaveBeenCalledTimes(1);
  });

  it('ends the process only after the wipe has finished', async () => {
    let finishTeardown: () => void = () => undefined;
    (teardownDb as jest.Mock).mockReturnValue(
      new Promise<void>((resolve) => {
        finishTeardown = resolve;
      }),
    );

    const reset = resetApp();
    await Promise.resolve();
    expect(endProcess).not.toHaveBeenCalled();

    finishTeardown();
    await reset;
    expect(endProcess).toHaveBeenCalledTimes(1);
  });

  it('wipes without quitting on iOS, which has no API for it', async () => {
    Platform.OS = 'ios';

    await resetApp();

    expect(secureStorage.clearAll).toHaveBeenCalledTimes(1);
    expect(endProcess).not.toHaveBeenCalled();

    Platform.OS = 'android';
  });

  it('deletes the first-sync zip', async () => {
    await resetApp();

    expect(deleteArchive).toHaveBeenCalledTimes(1);
  });

  it('deletes the patient photos', async () => {
    await resetApp();

    expect(deleteAllPhotos).toHaveBeenCalledTimes(1);
  });

  it('stops the background work before the wipe', async () => {
    await resetApp();

    const cleared = (AsyncStorage.clear as jest.Mock).mock.invocationCallOrder[0];
    for (const stop of [stopBackboneAlerts, stopMonitorService, stopBatteryGuard]) {
      expect(stop).toHaveBeenCalledTimes(1);
      expect((stop as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan(cleared);
    }
  });

  it('still wipes when a background task will not stop', async () => {
    (stopMonitorService as jest.Mock).mockRejectedValueOnce(new Error('busy'));

    await resetApp();

    expect(stopBatteryGuard).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.clear).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledWith('[reset] a task did not stop', expect.any(Error));
    expect(useAuthStore.getState().status).toBe('needsSetup');
  });

  it('still wipes and quits when the photos will not delete', async () => {
    (deleteAllPhotos as jest.Mock).mockImplementationOnce(() => {
      throw new Error('file busy');
    });

    await resetApp();

    expect(secureStorage.clearAll).toHaveBeenCalledTimes(1);
    expect(teardownDb).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.clear).toHaveBeenCalledTimes(1);
    expect(deleteArchive).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(endProcess).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().status).toBe('needsSetup');
  });

  it('still wipes and quits when the zip will not delete', async () => {
    (deleteArchive as jest.Mock).mockImplementation(() => {
      throw new Error('file busy');
    });

    await resetApp();

    expect(secureStorage.clearAll).toHaveBeenCalledTimes(1);
    expect(teardownDb).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.clear).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(endProcess).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().status).toBe('needsSetup');
  });
});
