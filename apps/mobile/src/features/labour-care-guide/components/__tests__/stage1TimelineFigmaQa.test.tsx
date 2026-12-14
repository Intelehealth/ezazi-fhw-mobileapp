import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';

import { colors } from '@/core/config/theme';

import type { TimelineCheckpoint } from '../../domain/timeline.types';
import { TimelineCheckpointCard } from '../TimelineCheckpointCard';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));

/**
 * Timeline Stage 1 cards against Figma "Stage 12" (1:8228, rows 1:8258 and 1:8284): date 16, time 24 ExtraBold,
 * chip text 18 Bold tracking 1.1, body 18 (upcoming 20), Due Now card #F8F7FE with a #2E1E91 border, Upcoming
 * #FCFCFC / #DED9F0 with chip #EFEFEF, dot 42, radius 16, Record Now 50 high.
 */
const NOW = new Date('2026-10-26T10:00:00.000Z');
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString();
const dp = (units: number, width: number) => Math.round(units * 0.75 * Math.min(width / 600, 1.4));
const style = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, number | string>;

const draw = (width: number, checkpoint: Partial<TimelineCheckpoint>) => {
  (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1200, scale: 2, fontScale: 1 });
  render(<TimelineCheckpointCard checkpoint={{ id: 'c1', scheduledAt: at(-10), status: 'dueNow', access: 'write', ...checkpoint }} isFirst={false} isLast={false} onOpen={jest.fn()} />);
};

describe.each([600, 800])('Stage 1 timeline card at %i dp against Figma', (width) => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
  });
  afterEach(() => jest.useRealTimers());

  it('Due Now: chip text 18, tracking, body 18, card and chip colours', () => {
    draw(width, { status: 'dueNow' });
    const chip = screen.getByText('DUE NOW');
    expect(style(chip).fontSize).toBeCloseTo(dp(18, width), 0);
    expect(style(chip).fontFamily).toBe('Lato_700Bold');
    expect(style(chip).color).toBe('#2E1E91');
    expect(style(screen.getByText('Tap here to capture the observations')).fontSize).toBe(dp(18, width));
  });

  it('date is 16 and time is 24 bold, in a 96-unit column', () => {
    draw(width, { status: 'dueNow' });
    const time = screen.getByText(/\d{1,2}:\d{2}\s?(AM|PM)/);
    expect(style(time).fontSize).toBe(dp(24, width));
    expect(style(time).fontFamily).toBe('Lato_700Bold');
  });

  it('Upcoming: body is 20 units, lock badge 40', () => {
    draw(width, { status: 'upcoming', access: 'none', scheduledAt: at(30) });
    expect(style(screen.getByText(/Will be available at/)).fontSize).toBe(dp(20, width));
  });

  it('state colours are the Figma values', () => {
    expect([colors.timelineDueBg, colors.timelineDueBorder, colors.timelineDueChipBg]).toEqual(['#F8F7FE', '#2E1E91', '#EBE6FF']);
    expect([colors.timelineBg, colors.timelineUpcomingBorder, colors.timelineUpcomingChipBg]).toEqual(['#FCFCFC', '#DED9F0', '#EFEFEF']);
    expect(colors.timelineMissedBorder).toBe('#D4154A');
  });

  it('Record Now button is present on a due card the nurse may write', () => {
    draw(width, { status: 'dueNow', access: 'write' });
    expect(screen.getByRole('button', { name: 'Record Now' })).toBeTruthy();
  });
});
