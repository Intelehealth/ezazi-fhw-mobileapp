import '@/core/i18n';
import { render, screen, fireEvent, within } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Circle, Path } from 'react-native-svg';
import { colors, dimens, fontSizes } from '@/core/config/theme';
import { InitialsAvatar } from '@/core/ui/InitialsAvatar';
import { HomePatientCard, type HomePatientCardProps } from '../HomePatientCard';

// The real window by default, so the tests that set no size see the jest window as before.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

const setWindow = (width: number, fontScale = 1) =>
  windowMock.mockReturnValue({ width, height: 640, scale: 2, fontScale });

const FULL: HomePatientCardProps = {
  name: 'Priya Jadhav',
  openmrsId: 'ID-987653',
  age: 28,
  bedNumber: '52',
  stage: 1,
  observation: { kind: 'dueNow' },
  ring: { value: 5, tone: 'due' },
  testID: 'card',
};

// The chevron is an svg Path too, so look only inside the ring.
function inRing() {
  return within(screen.getByTestId('patient-card-ring'));
}

function colorOfText(text: string): string | undefined {
  const style = StyleSheet.flatten(screen.getByText(text).props.style) as { color?: string };
  return style.color;
}

function marginTopOfText(text: string): number | undefined {
  const style = StyleSheet.flatten(screen.getByText(text).props.style) as { marginTop?: number };
  return style.marginTop;
}

describe('HomePatientCard', () => {
  it('shows every field when every field is given', () => {
    render(<HomePatientCard {...FULL} />);

    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('ID-987653 · Age : 28')).toBeTruthy();
    expect(screen.getByText('Bed No : 52')).toBeTruthy();
    expect(screen.getByText('Stage 1')).toBeTruthy();
    expect(screen.getByText('Observation due')).toBeTruthy();
    expect(screen.getByTestId('patient-card-due-now')).toBeTruthy();
    expect(screen.getByText('DUE NOW')).toBeTruthy();
  });

  it('shows the time and no pill when the observation is in 15 minutes', () => {
    render(<HomePatientCard {...FULL} observation={{ kind: 'inMinutes', minutes: 15 }} />);

    expect(screen.getByText('IN 15 MIN')).toBeTruthy();
    expect(screen.getByTestId('patient-card-due-in')).toBeTruthy();
    expect(screen.queryByTestId('patient-card-due-now')).toBeNull();
    expect(screen.queryByText('DUE NOW')).toBeNull();
  });

  it('draws only the name when only the name is given', () => {
    render(<HomePatientCard name="Priya Jadhav" />);

    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.queryByText(/ID-/)).toBeNull();
    expect(screen.queryByText(/Bed No/)).toBeNull();
    expect(screen.queryByText(/Stage/)).toBeNull();
    expect(screen.queryByText('Observation due')).toBeNull();
    expect(screen.queryByTestId('patient-card-due-now')).toBeNull();
    expect(screen.queryByTestId('patient-card-due-in')).toBeNull();
    expect(screen.queryByTestId('patient-card-ring')).toBeNull();
  });

  it('shows the id alone when no age is given', () => {
    render(<HomePatientCard name="Priya Jadhav" openmrsId="ID-987653" />);

    expect(screen.getByText('ID-987653')).toBeTruthy();
    expect(screen.queryByText(/Age/)).toBeNull();
  });

  it('shows the age alone when no id is given', () => {
    render(<HomePatientCard name="Priya Jadhav" age={28} />);

    expect(screen.getByText('Age : 28')).toBeTruthy();
  });

  it('keeps the name to one line with an ellipsis', () => {
    render(<HomePatientCard {...FULL} />);

    const nameText = screen.getByText('Priya Jadhav');
    expect(nameText.props.numberOfLines).toBe(1);
    expect(nameText.props.ellipsizeMode).toBe('tail');
  });

  it('draws the "due" ring in the due colours', () => {
    render(<HomePatientCard {...FULL} ring={{ value: 5, tone: 'due' }} />);

    expect(screen.getByTestId('patient-card-ring')).toBeTruthy();
    expect(inRing().UNSAFE_getByType(Circle).props.stroke).toBe(colors.ringDueTrack);
    expect(inRing().UNSAFE_getByType(Path).props.stroke).toBe(colors.ringDueArc);
    expect(colorOfText('5')).toBe(colors.ringDueArc);
  });

  it('draws the "soon" ring in the soon colours', () => {
    render(<HomePatientCard {...FULL} ring={{ value: 3, tone: 'soon' }} />);

    expect(inRing().UNSAFE_getByType(Circle).props.stroke).toBe(colors.ringSoonTrack);
    expect(inRing().UNSAFE_getByType(Path).props.stroke).toBe(colors.ringSoonArc);
    expect(colorOfText('3')).toBe(colors.ringSoonNumber);
  });

  it('draws the arc from -54° clockwise to 178°, as the Figma ring', () => {
    render(<HomePatientCard {...FULL} />);

    // The jest window is 750 wide, so the tablet branch with scale 750 / 600 = 1.25,
    // rounded as useResponsive's scale() does.
    const TABLET_SCALE = 1.25;
    const size = Math.round(dimens.patientCardRing.tablet * TABLET_SCALE);
    const stroke = Math.round(dimens.patientCardRingStroke.tablet * TABLET_SCALE);
    const c = size / 2;
    const r = (size - stroke) / 2;
    const start = (-54 * Math.PI) / 180;
    const end = (178 * Math.PI) / 180;
    const expected =
      `M ${c + r * Math.cos(start)} ${c + r * Math.sin(start)} ` +
      `A ${r} ${r} 0 1 1 ${c + r * Math.cos(end)} ${c + r * Math.sin(end)}`;

    expect(inRing().UNSAFE_getByType(Path).props.d).toBe(expected);
  });

  it('reads every drawn line to a screen reader, in order, without the ring number', () => {
    render(<HomePatientCard {...FULL} />);

    expect(screen.getByTestId('card').props.accessibilityLabel).toBe(
      'Priya Jadhav, ID-987653 · Age\u00a0:\u00a028, ' +
        'Bed No : 52, Stage 1, Observation due, DUE NOW',
    );
  });

  it('reads only the name when only the name is given', () => {
    render(<HomePatientCard name="Priya Jadhav" testID="card" />);

    expect(screen.getByTestId('card').props.accessibilityLabel).toBe('Priya Jadhav');
  });

  it('calls onPress once when pressed', () => {
    const onPress = jest.fn();
    render(<HomePatientCard {...FULL} onPress={onPress} />);

    fireEvent.press(screen.getByTestId('card'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses the phone avatar and padding on a 360 dp phone', () => {
    setWindow(360);
    render(<HomePatientCard {...FULL} />);

    expect(screen.UNSAFE_getByType(InitialsAvatar).props.size).toBe(dimens.patientCardAvatar.phone);
    const style = StyleSheet.flatten(screen.getByTestId('card').props.style) as {
      paddingHorizontal?: number;
    };
    expect(style.paddingHorizontal).toBe(dimens.patientCardPadX.phone);
  });

  it('puts the text gap before the bed line when there is no id line', () => {
    setWindow(360);
    render(<HomePatientCard name="Priya Jadhav" bedNumber="52" />);

    expect(marginTopOfText('Bed No : 52')).toBe(dimens.patientCardTextGap.phone);
  });

  it('lets only the id line take a second line', () => {
    render(<HomePatientCard {...FULL} />);

    expect(screen.getByText('ID-987653 · Age : 28').props.numberOfLines).toBe(2);
    for (const line of ['Priya Jadhav', 'Bed No : 52', 'Stage 1', 'Observation due']) {
      expect(screen.getByText(line).props.numberOfLines).toBe(1);
    }
  });

  it('keeps "Age : 28" together with no-break spaces, and lets the line break around "·"', () => {
    render(<HomePatientCard {...FULL} />);

    expect(screen.getByText('ID-987653 · Age : 28').props.children).toBe(
      'ID-987653 · Age\u00a0:\u00a028',
    );
  });

  it('lets the card grow taller: a smallest height, never a fixed one', () => {
    setWindow(360);
    render(<HomePatientCard {...FULL} />);

    const style = StyleSheet.flatten(screen.getByTestId('card').props.style) as {
      height?: number;
      minHeight?: number;
    };
    expect(style.height).toBeUndefined();
    expect(style.minHeight).toBe(dimens.patientCardHeight.phone);
  });

  it('puts the text gap before the stage line', () => {
    setWindow(360);
    render(<HomePatientCard {...FULL} />);

    expect(marginTopOfText('Stage 1')).toBe(dimens.patientCardTextGap.phone);
  });

  it('reports disabled when it has no handler', () => {
    render(<HomePatientCard {...FULL} />);

    expect(screen.getByTestId('card').props.accessibilityState.disabled).toBe(true);
  });

  it('reports the button role', () => {
    render(<HomePatientCard {...FULL} />);

    expect(screen.getByTestId('card').props.accessibilityRole).toBe('button');
  });

  it('draws "IN 15 MIN" in the observation time colour', () => {
    render(<HomePatientCard {...FULL} observation={{ kind: 'inMinutes', minutes: 15 }} />);

    expect(colorOfText('IN 15 MIN')).toBe(colors.observationTime);
  });

  it('gives the ring arc round ends', () => {
    render(<HomePatientCard {...FULL} />);

    expect(inRing().UNSAFE_getByType(Path).props.strokeLinecap).toBe('round');
  });

  it('gives the name, detail and stage lines room for the tails of g, j, p, q and y', () => {
    setWindow(360);
    render(<HomePatientCard {...FULL} />);

    for (const line of ['Priya Jadhav', 'ID-987653 · Age : 28', 'Bed No : 52', 'Stage 1']) {
      const style = StyleSheet.flatten(screen.getByText(line).props.style) as {
        fontSize: number;
        lineHeight: number;
      };
      expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(1.2);
    }
  });

  it('tucks the bed line up under the id line by the extra line height', () => {
    setWindow(360);
    render(<HomePatientCard {...FULL} />);

    expect(marginTopOfText('Bed No : 52')).toBe(
      fontSizes.patientCardMeta.phone - dimens.patientCardMetaLineHeight.phone,
    );
  });
});
