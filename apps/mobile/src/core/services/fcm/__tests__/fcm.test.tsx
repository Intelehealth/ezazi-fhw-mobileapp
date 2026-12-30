import { act, renderHook } from '@testing-library/react-native';

import { onAppForeground } from '@/core/utils/permissions';

import {
  getFcmInitialTap,
  onFcmMessage,
  onFcmTapOpenedApp,
  onFcmTokenRefresh,
  setFcmBackgroundHandler,
} from '../fcmNative';
import { handleRemoteMessage } from '../handleMessage';
import { registerBackgroundHandler, useFcm } from '../index';
import { uploadDeviceToken } from '../tokenUpload';

jest.mock('../fcmNative', () => ({
  getFcmInitialTap: jest.fn().mockResolvedValue(null),
  onFcmMessage: jest.fn(),
  onFcmTapOpenedApp: jest.fn(),
  onFcmTokenRefresh: jest.fn(),
  setFcmBackgroundHandler: jest.fn(),
}));
jest.mock('../handleMessage', () => ({
  handleRemoteMessage: jest.fn().mockResolvedValue(undefined),
  handleFcmTap: jest.fn(),
}));
jest.mock('../tokenUpload', () => ({ uploadDeviceToken: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/core/utils/permissions', () => ({ onAppForeground: jest.fn() }));
jest.mock('@/core/services/notifications', () => ({
  PATIENTS_SHIFTED_KIND: 'patientsShifted',
  SERVER_MESSAGE_KIND: 'serverMessage',
}));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const stopRefresh = jest.fn();
const stopForeground = jest.fn();
const stopMessages = jest.fn();
const stopTaps = jest.fn();
const onTap = jest.fn();

const shiftPush = { data: { actionType: 'SHIFT_CHANGE' }, sentTime: 1700 };
const serverPush = { data: { any: 'x' }, notification: { title: 'T', body: 'B' }, sentTime: 1800 };

beforeEach(() => {
  jest.clearAllMocks();
  (onFcmTokenRefresh as jest.Mock).mockReturnValue(stopRefresh);
  (onAppForeground as jest.Mock).mockReturnValue(stopForeground);
  (onFcmMessage as jest.Mock).mockReturnValue(stopMessages);
  (onFcmTapOpenedApp as jest.Mock).mockReturnValue(stopTaps);
});

/** The listener the hook gave one of the subscribe functions. */
function listenerOf(subscribe: unknown): (value?: unknown) => void {
  return (subscribe as jest.Mock).mock.calls[0][0];
}

describe('registerBackgroundHandler', () => {
  it('hands every background push to handleRemoteMessage, with the app not open', async () => {
    registerBackgroundHandler();
    const handler = (setFcmBackgroundHandler as jest.Mock).mock.calls[0][0] as (message: unknown) => Promise<void>;

    await handler(shiftPush);

    expect(handleRemoteMessage).toHaveBeenCalledWith(shiftPush, { appOpen: false });
  });
});

describe('useFcm', () => {
  it('does nothing while disabled', () => {
    renderHook(() => useFcm(false, onTap));

    expect(uploadDeviceToken).not.toHaveBeenCalled();
    expect(onFcmMessage).not.toHaveBeenCalled();
    expect(getFcmInitialTap).not.toHaveBeenCalled();
  });

  it('uploads the token once enabled, again on a new token and on every return to the app', () => {
    renderHook(() => useFcm(true, onTap));
    expect(uploadDeviceToken).toHaveBeenCalledTimes(1);

    listenerOf(onFcmTokenRefresh)('new-token');
    listenerOf(onAppForeground)();

    expect(uploadDeviceToken).toHaveBeenCalledTimes(3);
  });

  it('hands a push that arrives with the app open to handleRemoteMessage', () => {
    renderHook(() => useFcm(true, onTap));

    listenerOf(onFcmMessage)(serverPush);

    expect(handleRemoteMessage).toHaveBeenCalledWith(serverPush, { appOpen: true });
  });

  it('a tap on a shift push Android showed, which started the app, opens Home as a patients-shifted tap', async () => {
    (getFcmInitialTap as jest.Mock).mockResolvedValueOnce(shiftPush);

    renderHook(() => useFcm(true, onTap));
    await act(async () => {});

    expect(onTap).toHaveBeenCalledWith({
      kind: 'patientsShifted',
      shownAt: '1700',
      buttonId: 'default',
      opens: 'Home',
      params: {},
    });
  });

  it('opens nothing when no tap started the app', async () => {
    renderHook(() => useFcm(true, onTap));
    await act(async () => {});

    expect(onTap).not.toHaveBeenCalled();
  });

  it('a tap on any other push Android showed, with the app in the background, opens Home as a server-message tap', () => {
    renderHook(() => useFcm(true, onTap));

    listenerOf(onFcmTapOpenedApp)(serverPush);

    expect(onTap).toHaveBeenCalledWith({
      kind: 'serverMessage',
      shownAt: '1800',
      buttonId: 'default',
      opens: 'Home',
      params: {},
    });
  });

  it('stops every listener when disabled (logout)', async () => {
    const { rerender } = renderHook(({ enabled }: { enabled: boolean }) => useFcm(enabled, onTap), {
      initialProps: { enabled: true },
    });

    await act(async () => {
      rerender({ enabled: false });
    });

    expect(stopRefresh).toHaveBeenCalledTimes(1);
    expect(stopForeground).toHaveBeenCalledTimes(1);
    expect(stopMessages).toHaveBeenCalledTimes(1);
    expect(stopTaps).toHaveBeenCalledTimes(1);
  });
});
