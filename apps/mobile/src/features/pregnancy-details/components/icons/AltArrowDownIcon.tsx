import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/core/config/theme';
import { fitSquare } from '@/core/ui/icons/fitSquare';
import type { IconProps } from '@/core/ui/icons/types';

/**
 * "Outline / Arrows / Alt Arrow Down", Figma export `chevron-down-field.svg`
 * (24 box, padding kept). Review card headers; the doctor fields pass `#A4A7AE`.
 */
export const AltArrowDownIcon: React.FC<IconProps> = ({ size = 24, color = colors.primary }) => (
  <Svg {...fitSquare(size, 24, 24)} viewBox="0 0 24 24" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M4.43056 8.51191C4.70012 8.19741 5.1736 8.16099 5.48809 8.43056L12 14.0122L18.5119 8.43056C18.8264 8.16099 19.2999 8.19741 19.5694 8.51191C19.839 8.8264 19.8026 9.29988 19.4881 9.56944L12.4881 15.5694C12.2072 15.8102 11.7928 15.8102 11.5119 15.5694L4.51191 9.56944C4.19741 9.29988 4.16099 8.8264 4.43056 8.51191Z"
      fill={color}
    />
  </Svg>
);
