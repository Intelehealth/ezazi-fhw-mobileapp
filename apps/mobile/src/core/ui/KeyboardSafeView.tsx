import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

/**
 * A screen body that shrinks above the keyboard, so the focused field and the bottom bar stay
 * visible. Android draws edge-to-edge, and the window no longer resizes for the keyboard
 * (`adjustResize` has no effect), so a screen with text fields low on the page must use this.
 *
 * The body is padded by how far its bottom edge sits below the keyboard's top edge, both in window coordinates.
 * 2026-12-15 (tablet run, Delivery Details): it used React Native's KeyboardAvoidingView with the body's measured
 * window top as the offset, which KeyboardAvoidingView reads only when the keyboard moves or its own height changes. When
 * the navigator's app bar shrank after the keyboard opened (the delivery strip gives way), the offset went stale and a
 * strip-high gap opened above the keyboard while the focused field sat half under it. The bottom edge does not move when
 * the app bar above changes height, so padding from it stays right.
 */
interface KeyboardSafeViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const KeyboardSafeView: React.FC<KeyboardSafeViewProps> = ({ children, style }) => {
  const anchor = useRef<View>(null);
  const [bottomInWindow, setBottomInWindow] = useState<number | null>(null);
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);

  const measure = useCallback(() => {
    anchor.current?.measureInWindow((_x, y, _width, height) => setBottomInWindow(Math.round(y + height)));
  }, []);

  useEffect(() => {
    const metrics = Keyboard.metrics();
    if (Keyboard.isVisible() && metrics) setKeyboardTop(metrics.screenY);
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      const top = event?.endCoordinates?.screenY;
      if (typeof top === 'number') setKeyboardTop(top);
      measure();
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardTop(null));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [measure]);

  const inset = keyboardTop !== null && bottomInWindow !== null ? Math.max(0, bottomInWindow - keyboardTop) : 0;

  return (
    <View ref={anchor} style={style} onLayout={measure}>
      <View style={[styles.fill, { paddingBottom: inset }]}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
