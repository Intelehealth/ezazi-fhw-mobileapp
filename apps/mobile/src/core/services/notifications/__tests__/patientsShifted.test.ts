import notifee from 'react-native-notify-kit';

import { PATIENTS_SHIFTED_KIND, showPatientsShifted } from '../patientsShifted';

jest.mock('react-native-notify-kit', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn().mockResolvedValue('id'),
    displayNotification: jest.fn().mockResolvedValue('id'),
  },
  AndroidImportance: { LOW: 2, DEFAULT: 3, HIGH: 4 },
}));
jest.mock('@/core/i18n', () => ({
  i18n: {
    t: (key: string, options?: Record<string, unknown>) =>
      options ? `t:${key}:${JSON.stringify(options)}` : `t:${key}`,
  },
}));
jest.mock('@/core/utils/datetime', () => ({ nowMs: () => 1_700_000_000_000 }));
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

/** The one argument of the first displayNotification call. */
function posted(): Record<string, unknown> {
  return (notifee.displayNotification as jest.Mock).mock.calls[0][0];
}

beforeEach(() => jest.clearAllMocks());

describe('showPatientsShifted', () => {
  it('creates the "Patients shifted to you" channel: high importance, the phone sound, no vibration (as the legacy)', async () => {
    await showPatientsShifted('Sunita', 1);

    expect(notifee.createChannel).toHaveBeenCalledWith({
      id: 'patients-shifted-v1',
      importance: 4,
      sound: 'default',
      vibration: false,
      name: 't:notifications.patientsShifted.channelName',
    });
  });

  it("one patient: the singular texts with the nurse's name, a fixed id, and a tap opens Home", async () => {
    await showPatientsShifted('Sunita', 1);

    expect(posted()).toEqual({
      id: 'patients-shifted',
      title: 't:notifications.patientsShifted.titleOne',
      body: 't:notifications.patientsShifted.bodyOne:{"nurse":"Sunita"}',
      data: { kind: 'patientsShifted', shownAt: '1700000000000', opens: 'Home' },
      android: { smallIcon: 'ic_notification', showTimestamp: true, sound: 'default', channelId: 'patients-shifted-v1' },
    });
  });

  it('two or more patients: the plural texts', async () => {
    await showPatientsShifted('Sunita', 2);

    expect(posted()).toMatchObject({
      title: 't:notifications.patientsShifted.titleMany',
      body: 't:notifications.patientsShifted.bodyMany:{"nurse":"Sunita"}',
    });
  });

  it('zero patients reads as one, as in the legacy', async () => {
    await showPatientsShifted('Sunita', 0);

    expect(posted()).toMatchObject({
      title: 't:notifications.patientsShifted.titleOne',
      body: 't:notifications.patientsShifted.bodyOne:{"nurse":"Sunita"}',
    });
  });

  it('names its kind, for code that reads taps', () => {
    expect(PATIENTS_SHIFTED_KIND).toBe('patientsShifted');
  });
});
