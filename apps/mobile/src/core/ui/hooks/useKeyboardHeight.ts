import { useEffect, useState } from 'react';
import { Dimensions, Keyboard } from 'react-native';

/**
 * The soft keyboard's height while it is on screen, else 0; listens only while `enabled`.
 * A React Native Modal is its own Android window and does not resize for the keyboard (edge-to-edge, statusBarTranslucent),
 * so a dialog with text boxes lifts itself by this height (device test 2026-12-11, End Stage sheets).
 */
export function useKeyboardHeight(enabled = true): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    // Android reports the keyboard height without the navigation bar under it, but the Modal window reaches the screen
    // bottom, so lift by the distance from the keyboard's top edge to the screen bottom when that is larger
    // (2026-12-12, device QA: Cancel / Confirm sat under the keyboard's toolbar row).
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      const end = event?.endCoordinates;
      const reported = Math.max(0, end?.height ?? 0);
      const fromTop = end?.screenY ? Math.max(0, Dimensions.get('screen').height - end.screenY) : 0;
      setHeight(Math.max(reported, fromTop));
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
      setHeight(0);
    };
  }, [enabled]);
  return height;
}
