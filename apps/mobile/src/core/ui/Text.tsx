import React from 'react';
import { Text as RNText, StyleSheet } from 'react-native';
import type { TextProps } from 'react-native';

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

  // A caller's own fontFamily wins. Otherwise the weight is carried by the font
  // file alone — Android falls back to Roboto if fontWeight is also set.
  if (flat?.fontFamily) return <RNText {...props} style={style} />;
  return <RNText {...props} style={[style, { fontFamily, fontWeight: 'normal' }]} />;
};
