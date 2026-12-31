import en from '@/core/i18n/locales/en.json';

// The other tests here mock i18n as `t:key`: they catch a wrong key in the code, but not a text that changed or went
// missing in en.json (the tray would then show the raw key). This one reads en.json itself. A new type adds its keys here.
describe('the English texts of every notification in this module', () => {
  it('the new-card alert', () => {
    expect(en.cardAlert).toEqual({
      channelName: 'New observation cards',
      title: 'Alert!',
      body: 'Time to collect the History data!',
    });
  });

  it('the low-battery warning and its two channels', () => {
    expect(en.batteryGuard.notification).toEqual({
      title: 'Low Battery',
      body: 'Battery is at {{percent}}%. Please plug in your device to keep the app running smoothly.',
    });
    expect(en.batteryGuard.channel).toEqual({ silent: 'Battery warnings', urgent: 'Battery warnings (urgent)' });
  });

  it('the server message and patients shifted to you', () => {
    expect(en.notifications).toEqual({
      serverMessage: { channelName: 'Messages' },
      patientsShifted: {
        channelName: 'Patients shifted to you',
        titleOne: 'New patient shifted to you',
        titleMany: 'New patients shifted to you',
        bodyOne: '{{nurse}} has shifted a patient to you',
        bodyMany: '{{nurse}} has shifted some patients to you',
      },
    });
  });
});
