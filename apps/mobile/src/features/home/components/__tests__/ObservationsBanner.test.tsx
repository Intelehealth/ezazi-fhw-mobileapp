import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { StyleSheet, TouchableOpacity, useWindowDimensions } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon, type IconName } from '@/core/ui/icons';
import { ObservationsBanner } from '../ObservationsBanner';

// The real window by default (jest's: 750 wide, font scale 2); a test may set the normal font size.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

/** Jest's own window (750 wide) at the phone's normal font size. */
const setNormalFontSize = () =>
  windowMock.mockReturnValue({ width: 750, height: 1334, scale: 2, fontScale: 1 });

function backgroundOf(testID: string): string | undefined {
  const style = StyleSheet.flatten(screen.getByTestId(testID).props.style) as {
    backgroundColor?: string;
  };
  return style.backgroundColor;
}

function colorOfText(text: string): string | undefined {
  const style = StyleSheet.flatten(screen.getByText(text).props.style) as { color?: string };
  return style.color;
}

function colorOfIcon(name: IconName): string {
  const found = screen.UNSAFE_getAllByType(AppIcon).filter((node) => node.props.name === name);
  if (found.length !== 1) throw new Error(`expected one ${name} icon, found ${found.length}`);
  return found[0].props.color as string;
}

describe('ObservationsBanner', () => {
  it('shows the due look with its counts and the alerts link', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    expect(screen.getByText('5 Observations due now')).toBeTruthy();
    expect(screen.getByText('3 Patients')).toBeTruthy();
    expect(backgroundOf('observations-banner')).toBe(colors.observationsDueBg);
    expect(screen.getByText('View alerts')).toBeTruthy();
  });

  it('writes one observation and one patient in the singular', () => {
    render(<ObservationsBanner dueCount={1} patientCount={1} />);

    expect(screen.getByText('1 Observation due now')).toBeTruthy();
    expect(screen.getByText('1 Patient')).toBeTruthy();
  });

  it('shows the nothing-due look with no link', () => {
    render(<ObservationsBanner dueCount={0} patientCount={0} />);

    expect(screen.getByText('No observations scheduled')).toBeTruthy();
    expect(screen.getByText('0 Patients')).toBeTruthy();
    expect(backgroundOf('observations-banner')).toBe(colors.observationsEmptyBg);
    expect(screen.queryByTestId('observations-view-alerts')).toBeNull();
  });

  it('calls onViewAlerts once and paints the link in the due accent', () => {
    const onViewAlerts = jest.fn();
    render(<ObservationsBanner dueCount={5} patientCount={3} onViewAlerts={onViewAlerts} />);

    fireEvent.press(screen.getByTestId('observations-view-alerts'));

    expect(onViewAlerts).toHaveBeenCalledTimes(1);
    expect(colorOfText('View alerts')).toBe(colors.observationsDueAccent);
  });

  it('greys the link out when nothing passes onViewAlerts', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    expect(
      screen.getByTestId('observations-view-alerts').props.accessibilityState.disabled,
    ).toBe(true);

    // The host View carries no `disabled`; read it off the TouchableOpacity itself.
    const touchable = screen
      .UNSAFE_getAllByType(TouchableOpacity)
      .find((node) => node.props.testID === 'observations-view-alerts');
    expect(touchable?.props.disabled).toBe(true);
    expect(colorOfText('View alerts')).toBe(colors.textDisabled);
  });

  it('leaves the card content at its top padding', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    const style = StyleSheet.flatten(
      screen.getByTestId('observations-banner').props.style,
    ) as { justifyContent?: string };
    expect(style.justifyContent ?? 'flex-start').toBe('flex-start');
  });

  it('gives the link a 48 dp touch area without making the row taller', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    const link = screen.getByTestId('observations-view-alerts');
    const style = StyleSheet.flatten(link.props.style) as { minHeight?: number };
    expect(style.minHeight).toBeUndefined();

    // The jest window is 750 wide, so useResponsive takes the tablet branch (scale 1.25).
    const lineHeight = Math.round(dimens.observationsLineLineHeight.tablet * 1.25);
    const slop = link.props.hitSlop as { top: number; bottom: number };
    expect(slop.top + slop.bottom + lineHeight).toBeGreaterThanOrEqual(48);
  });

  it('draws the due title and the bell in the due accent', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    expect(colorOfText('5 Observations due now')).toBe(colors.observationsDueAccent);
    expect(colorOfIcon('bell')).toBe(colors.observationsDueAccent);
  });

  it('draws the nothing-due title and the bell in the empty text colour', () => {
    render(<ObservationsBanner dueCount={0} patientCount={0} />);

    expect(colorOfText('No observations scheduled')).toBe(colors.observationsEmptyText);
    expect(colorOfIcon('bell')).toBe(colors.observationsEmptyText);
  });

  it('greys the link chevron out with its text when nothing passes onViewAlerts', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    expect(colorOfIcon('chevronRightLine')).toBe(colors.textDisabled);
  });

  it('names the link with the "View alerts" text', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} onViewAlerts={jest.fn()} />);

    expect(screen.getByTestId('observations-view-alerts').props.accessibilityLabel).toBe(
      'View alerts',
    );
  });

  it('keeps the title to two lines and lets it shrink to fit them at a large font size', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    const title = screen.getByText('5 Observations due now');
    expect(title.props.numberOfLines).toBe(2);
    expect(title.props.adjustsFontSizeToFit).toBe(true);
  });

  it('keeps the title at full size at the normal font size', () => {
    setNormalFontSize();
    render(<ObservationsBanner dueCount={5} patientCount={3} />);

    expect(screen.getByText('5 Observations due now').props.adjustsFontSizeToFit).toBe(false);
  });

  it('reports the button role on "View alerts"', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} onViewAlerts={jest.fn()} />);

    expect(screen.getByTestId('observations-view-alerts').props.accessibilityRole).toBe('button');
  });

  it('centres the touch area on "View alerts": as much reach above as below', () => {
    render(<ObservationsBanner dueCount={5} patientCount={3} onViewAlerts={jest.fn()} />);

    const slop = screen.getByTestId('observations-view-alerts').props.hitSlop as {
      top: number;
      bottom: number;
    };
    expect(slop.top).toBe(slop.bottom);
  });
});
