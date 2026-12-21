import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/core/config/theme';
import { fitSquare } from '@/core/ui/icons/fitSquare';
import type { IconProps } from '@/core/ui/icons/types';

/**
 * "Outline / Messages, Conversation / Unread", Figma export `tick-circle-unread.svg`
 * (23 box, padding kept). The selected risk chip: a plain tick, no circle.
 */
export const UnreadIcon: React.FC<IconProps> = ({ size = 23, color = colors.white }) => (
  <Svg {...fitSquare(size, 23, 23)} viewBox="0 0 23 23" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M17.7227 6.64605C18.0217 6.90711 18.0525 7.36116 17.7914 7.66019L10.2617 16.2852C10.1252 16.4415 9.92778 16.5313 9.72024 16.5313C9.5127 16.5313 9.31528 16.4415 9.17879 16.2852L6.16689 12.8352C5.90583 12.5362 5.93661 12.0821 6.23564 11.8211C6.53467 11.56 6.98872 11.5908 7.24978 11.8898L9.72024 14.7196L16.7086 6.71481C16.9696 6.41578 17.4237 6.38499 17.7227 6.64605Z"
      fill={color}
    />
  </Svg>
);
