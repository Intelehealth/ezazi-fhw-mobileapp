import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/core/config/theme';

import type { IconProps } from './types';

/**
 * Figma "x" (Delivery Details header close): two round-capped strokes in a 45-unit box, 22.5 long at a 2.8125 weight.
 * Exported 45×45 (1:10982, 2026-12-10).
 */
export const CloseXIcon: React.FC<IconProps> = ({ size = 45, color = colors.primaryTextDarkFigma }) => (
  <Svg width={size} height={size} viewBox="0 0 45 45" fill="none">
    <Path d="M33.75 11.25L11.25 33.75" stroke={color} strokeWidth={2.8125} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M11.25 11.25L33.75 33.75" stroke={color} strokeWidth={2.8125} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
