import React from 'react';
import { Text as RNText, StyleSheet, useWindowDimensions } from 'react-native';
import type { TextProps } from 'react-native';

/** The most the phone's font-size setting may grow a font size, app-wide. */
export const MAX_TEXT_SCALE = 1.3;

/**
 * True when the phone's font size is above normal. React Native's shrink-to-fit rounds each
 * size step down, so it can draw text smaller even when it fits: our labels turn it on only then.
 */
export const useShrinkToFit = (): boolean => (useWindowDimensions()?.fontScale || 1) > 1;

/**
 * App-wide Text, in Lato. Loaded faces are 400, 700 and 900 (App.tsx): 900+ is
 * Black, 500–800 is Bold, lighter is Regular. A caller's own fontFamily wins.
 */
const latoFace = (weight: unknown): string => {
  if (weight === 'bold') return 'Lato_700Bold';
  const n = Number(weight ?? 400);
  if (Number.isNaN(n)) return 'Lato_400Regular';
  if (n >= 900) return 'Lato_900Black';
  return n >= 500 ? 'Lato_700Bold' : 'Lato_400Regular';
};

export const Text: React.FC<TextProps> = ({ style, ...props }) => {
  const flat = StyleSheet.flatten(style);
  const fontFamily = latoFace(flat?.fontWeight);

  // Android caps only the font size: above the 1.3 setting, line height and letter spacing
  // still grow (accepted). A caller's allowFontScaling={false} keeps the text fixed, no cap.
  const cap: Partial<TextProps> =
    props.allowFontScaling === false ? {} : { maxFontSizeMultiplier: MAX_TEXT_SCALE };

  // A caller's own fontFamily wins. Otherwise the weight is carried by the font
  // file alone — Android falls back to Roboto if fontWeight is also set.
  if (flat?.fontFamily) return <RNText {...props} {...cap} style={style} />;
  return <RNText {...props} {...cap} style={[style, { fontFamily, fontWeight: 'normal' }]} />;
};
