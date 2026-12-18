import React, { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

/**
 * A screen body that shrinks above the keyboard, so the focused field and the bottom bar stay
 * visible. Android draws edge-to-edge, and the window no longer resizes for the keyboard
 * (`adjustResize` has no effect), so a screen with text fields low on the page must use this.
 *
 * The keyboard reports its top in window coordinates while KeyboardAvoidingView compares it with
 * its own layout, which starts below the navigator's app bar. The view's window position is
 * measured once laid out and passed as the offset, so no screen has to know the app bar height.
 */
interface KeyboardSafeViewProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const KeyboardSafeView: React.FC<KeyboardSafeViewProps> = ({ children, style }) => {
  const anchor = useRef<View>(null);
  const [windowTop, setWindowTop] = useState(0);

  const measure = useCallback(() => {
    anchor.current?.measureInWindow((_x, y) => setWindowTop(Math.max(0, Math.round(y))));
  }, []);

  return (
    <View ref={anchor} style={style} onLayout={measure}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding" keyboardVerticalOffset={windowTop}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
