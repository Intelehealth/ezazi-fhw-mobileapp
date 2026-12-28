import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Whether the keyboard is open, from React Native's own events (the "Did" ones are the
 * pair Android sends). The End Shift screens hide the Continue bar while it is.
 */
export function useKeyboardShown(): boolean {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return shown;
}
