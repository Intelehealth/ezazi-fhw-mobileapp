import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/core/config/theme';

import type { IconProps } from './types';

/** Figma "Icons" (the leading check of a picked-value pill, 18×18, stroke 1.5; frame 1:14749, exported 2026-12-10). */
export const CheckIcon: React.FC<IconProps> = ({ size = 18, color = colors.primary }) => (
  <Svg width={size} height={size} viewBox="0 0 18 18" fill="none">
    <Path d="M15 4.5L6.75 12.75L3 9" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
