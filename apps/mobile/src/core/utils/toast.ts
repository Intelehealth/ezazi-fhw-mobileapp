import { Platform, ToastAndroid } from 'react-native';

/** Android only, as the legacy's Toast.makeText(...).show(). Short unless told 'long'. */
export function showToast(message: string, length: 'short' | 'long' = 'short'): void {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, length === 'long' ? ToastAndroid.LONG : ToastAndroid.SHORT);
  }
}
