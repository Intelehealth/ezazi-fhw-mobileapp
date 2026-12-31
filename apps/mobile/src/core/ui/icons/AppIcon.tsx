import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { iconPaths, type IconName } from './iconPaths';

interface AppIconProps {
  name: IconName;
  color: string;
  size?: number;
}

/** Tiny renderer so screens stop writing raw <Svg><Path/></Svg> blocks. */
export const AppIcon: React.FC<AppIconProps> = ({ name, color, size = 24 }) => {
  const def = iconPaths[name];
  const d = typeof def === 'string' ? def : def.d;
  // A stroke entry carries its own width; it is drawn with no fill, round ends and round joins.
  const strokeWidth =
    typeof def === 'string' || !('strokeWidth' in def) ? undefined : def.strokeWidth;
  const fillRule = typeof def === 'string' || !('fillRule' in def) ? undefined : def.fillRule;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {strokeWidth === undefined ? (
        <Path d={d} fill={color} fillRule={fillRule} />
      ) : (
        <Path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
};
