import { useWindowDimensions } from 'react-native';

import { useKeyboardVisible } from '@/core/ui/hooks/useKeyboardVisible';

/** How much of the form's chrome is drawn: the app bar (navigator) and the screen read the same answer. */
export interface DeliveryChrome {
  keyboardVisible: boolean;
  /** Turned sideways (wider than tall). */
  sideways: boolean;
  /** The strip and the title give way: the keyboard is up, or the device is sideways. */
  compactChrome: boolean;
  /** Sideways with the keyboard up (about 400 px of viewport): the patient app bar gives way too. */
  headerHidden: boolean;
}

/**
 * With the soft keyboard open, or turned sideways, the form needs the room: the bottom bar and the strip + title give
 * way (they come back with the keyboard closed / upright) so the scrolling form keeps the viewport. Sideways with the
 * keyboard up the patient app bar gives way too, so the focused field and its error stay in view.
 */
export function useDeliveryChrome(): DeliveryChrome {
  const keyboardVisible = useKeyboardVisible();
  const { width, height } = useWindowDimensions();
  const sideways = width > height;
  return { keyboardVisible, sideways, compactChrome: keyboardVisible || sideways, headerHidden: keyboardVisible && sideways };
}
