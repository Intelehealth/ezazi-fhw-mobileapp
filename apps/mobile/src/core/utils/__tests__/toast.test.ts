import { Platform, ToastAndroid } from 'react-native';

import { showToast } from '../toast';

describe('showToast', () => {
  beforeEach(() => {
    jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
    jest.replaceProperty(ToastAndroid, 'LONG', 1); // under jest SHORT and LONG are both 0
    Platform.OS = 'android';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is short by default', () => {
    showToast('Saved');
    expect(ToastAndroid.show).toHaveBeenCalledWith('Saved', ToastAndroid.SHORT);
  });

  it('is long when asked', () => {
    showToast('App Reset is done!', 'long');
    expect(ToastAndroid.show).toHaveBeenCalledWith('App Reset is done!', ToastAndroid.LONG);
  });

  it('shows nothing off Android', () => {
    Platform.OS = 'ios';
    showToast('Saved');
    expect(ToastAndroid.show).not.toHaveBeenCalled();
    Platform.OS = 'android';
  });
});
