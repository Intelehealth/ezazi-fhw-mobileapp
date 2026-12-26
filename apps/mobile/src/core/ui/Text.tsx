import React from 'react';
import { Text as RNText, StyleSheet, useWindowDimensions } from 'react-native';
import type { TextProps, TextStyle } from 'react-native';

/** The most the phone's font-size setting may grow text, app-wide. */
export const MAX_TEXT_SCALE = 1.3;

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

/**
 * A set fontSize is scaled here by hand, with its lineHeight and letterSpacing. On the
 * New Architecture, Android caps fontSize at maxFontSizeMultiplier but grows lineHeight
 * by the full system scale, so lines would get taller than the text and clip.
 */
const scaledSize = (flat: TextStyle | undefined, k: number): TextStyle | null => {
  if (typeof flat?.fontSize !== 'number') return null;
  return {
    fontSize: flat.fontSize * k,
    ...(typeof flat.lineHeight === 'number' ? { lineHeight: flat.lineHeight * k } : {}),
    ...(typeof flat.letterSpacing === 'number' ? { letterSpacing: flat.letterSpacing * k } : {}),
  };
};

export const Text: React.FC<TextProps> = ({ style, ...props }) => {
  // A font scale below 1 is honoured as it is.
  const k = Math.min(useWindowDimensions()?.fontScale || 1, MAX_TEXT_SCALE);
  const flat = StyleSheet.flatten(style);
  const fontFamily = latoFace(flat?.fontWeight);

  const fixedSize = props.allowFontScaling === false;
  const sized = fixedSize ? null : scaledSize(flat, k);
  const scaling: Partial<TextProps> = sized
    ? { allowFontScaling: false }
    : fixedSize
      ? {}
      : { maxFontSizeMultiplier: MAX_TEXT_SCALE };

  // A caller's own fontFamily wins. Otherwise the weight is carried by the font
  // file alone — Android falls back to Roboto if fontWeight is also set.
  if (flat?.fontFamily) return <RNText {...props} {...scaling} style={[style, sized]} />;
  return (
    <RNText {...props} {...scaling} style={[style, sized, { fontFamily, fontWeight: 'normal' }]} />
  );
};
