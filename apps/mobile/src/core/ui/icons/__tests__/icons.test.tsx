import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { Path } from 'react-native-svg';
import type { ReactTestRendererJSON } from 'react-test-renderer';

import { iconPaths, type IconName } from '../iconPaths';
import {
  AppIcon,
  ChatRoundIcon,
  DangerTriangleIcon,
  LockKeyholeBadgeIcon,
  NetworkErrorIcon,
  PillIcon,
  VideoCameraIcon,
} from '../index';

// The rendered <Svg>'s size and fill colours, read off the host tree.
const svg = () => screen.toJSON() as ReactTestRendererJSON;
const fills = (): unknown[] => {
  const found: unknown[] = [];
  const walk = (node: ReactTestRendererJSON) => {
    if (node.type === 'RNSVGPath') found.push(node.props.fill);
    for (const child of node.children ?? []) if (typeof child !== 'string') walk(child);
  };
  walk(svg());
  return found;
};
// Every <Path>'s own props, for the stroke entries.
const paths = (): Record<string, unknown>[] => {
  const found: Record<string, unknown>[] = [];
  const walk = (node: ReactTestRendererJSON) => {
    if (node.type === 'RNSVGPath') found.push(node.props as Record<string, unknown>);
    for (const child of node.children ?? []) if (typeof child !== 'string') walk(child);
  };
  walk(svg());
  return found;
};

const FIGMA_ICONS: [string, React.FC<{ size?: number; color?: string }>][] = [
  ['DangerTriangleIcon', DangerTriangleIcon],
  ['NetworkErrorIcon', NetworkErrorIcon],
  ['VideoCameraIcon', VideoCameraIcon],
  ['PillIcon', PillIcon],
  ['ChatRoundIcon', ChatRoundIcon],
];

/** Every icon component draws an <Svg> at its default size and at a given one. */
describe('icons', () => {
  it.each(FIGMA_ICONS)('%s renders with its defaults and with a size and colour', (_name, Icon) => {
    const { rerender } = render(<Icon />);
    expect(svg().type).toBe('RNSVGSvgView');
    expect(fills().length).toBeGreaterThan(0);

    rerender(<Icon size={20} color="#123456" />);
    expect(Math.max(Number(svg().props.width), Number(svg().props.height))).toBeCloseTo(20);
    expect(fills().length).toBeGreaterThan(0);
  });

  it('LockKeyholeBadgeIcon renders at its default 40 and at a given size', () => {
    const { rerender } = render(<LockKeyholeBadgeIcon />);
    expect(svg().props).toMatchObject({ width: 40, height: 40 });

    rerender(<LockKeyholeBadgeIcon size={24} />);
    expect(svg().props).toMatchObject({ width: 24, height: 24 });
  });

  it('AppIcon draws every registry entry, 24 by default', () => {
    for (const name of Object.keys(iconPaths) as IconName[]) {
      render(<AppIcon name={name} color="#2E1E91" />);
      expect(svg().props).toMatchObject({ width: 24, height: 24 });
      expect(fills()).toHaveLength(1);
    }

    render(<AppIcon name="close" color="#2E1E91" size={16} />);
    expect(svg().props).toMatchObject({ width: 16, height: 16 });
  });

  it('AppIcon draws a stroke entry with the colour on the stroke and no fill', () => {
    render(<AppIcon name="arrowRight" color="#FFFFFF" />);

    const drawn = paths();
    expect(drawn).toHaveLength(1);
    // react-native-svg turns a colour into { type: 0, payload: <argb> }; white is 0xFFFFFFFF.
    expect(drawn[0].stroke).toEqual({ type: 0, payload: 0xffffffff });
    expect(drawn[0].strokeWidth).toBe(iconPaths.arrowRight.strokeWidth);
    expect(drawn[0].fill).toBeNull();
  });

  // Read off the <Path> element itself: react-native-svg turns these names into numbers on the host.
  it('AppIcon passes a fill entry\'s fillRule to its Path', () => {
    expect(iconPaths.locationPin.fillRule).toBe('evenodd');

    render(<AppIcon name="locationPin" color="#2E1E91" />);

    expect(screen.UNSAFE_getByType(Path).props.fillRule).toBe('evenodd');
  });

  it('AppIcon draws a stroke entry with round ends and joins and no fill', () => {
    render(<AppIcon name="menu" color="#2E1E91" />);

    const path = screen.UNSAFE_getByType(Path).props;
    expect(path.strokeLinecap).toBe('round');
    expect(path.strokeLinejoin).toBe('round');
    expect(path.fill).toBe('none');
  });
});
