import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/core/config/theme';
import { fitSquare } from '@/core/ui/icons/fitSquare';
import type { IconProps } from '@/core/ui/icons/types';

/**
 * "x", Figma export `close-x.svg`
 * (45 box, padding kept). The header close button. Draw it at the full close size.
 */
export const CloseXIcon: React.FC<IconProps> = ({ size = 45, color = colors.primaryTextFigma }) => (
  <Svg {...fitSquare(size, 45, 45)} viewBox="0 0 45 45" fill="none">
    <Path
      d="M33.75 11.25L11.25 33.75"
      stroke={color}
      strokeWidth={2.8125}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M11.25 11.25L33.75 33.75"
      stroke={color}
      strokeWidth={2.8125}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
