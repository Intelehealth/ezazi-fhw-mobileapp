import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, View } from 'react-native';
import { InitialsAvatar } from '@/core/ui/InitialsAvatar';
import { PatientListRow } from '../PatientListRow';

const onPress = jest.fn();

const NAME = 'Priya Jadhav';
const META = 'ID-123 · 28 yrs · Bed 4';
const STATUS = 'Stage 1 · Active labour';
const MISSED = 'Observation Missed';
const DUE_LINE = 'Due at 2:30 PM';

describe('PatientListRow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the name it is given', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    expect(screen.getByText(NAME)).toBeTruthy();
  });

  it('shows the meta line it is given', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    expect(screen.getByText(META)).toBeTruthy();
  });

  it('shows the status line when there is one', () => {
    render(<PatientListRow name={NAME} meta={META} statusLine={STATUS} onPress={onPress} />);

    expect(screen.getByText(STATUS)).toBeTruthy();
  });

  // A patient with no stage has no third line at all — not a blank one.
  it('draws no status line when there is none', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    expect(screen.queryByText(STATUS)).toBeNull();
  });

  // The pill reads its own label through t(), which is why this file loads
  // i18n — jest.setup.js does not.
  it('shows the pill when there is one', () => {
    render(<PatientListRow name={NAME} meta={META} pill="missed" onPress={onPress} />);

    expect(screen.getByText(MISSED)).toBeTruthy();
  });

  it('draws no pill when there is none', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    expect(screen.queryByText(MISSED)).toBeNull();
  });

  it('shows the due line under the pill', () => {
    render(
      <PatientListRow
        name={NAME}
        meta={META}
        pill="missed"
        dueLine={DUE_LINE}
        onPress={onPress}
      />,
    );

    expect(screen.getByText(DUE_LINE)).toBeTruthy();
  });

  // With neither, the right column is not drawn at all, so it takes no width.
  it('draws no due line when there is none', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    expect(screen.queryByText(DUE_LINE)).toBeNull();
    expect(screen.queryByText(MISSED)).toBeNull();
  });

  // The whole card is the target, not the name alone.
  it('opens once when the card is pressed', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    fireEvent.press(screen.getByRole('button'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('draws the initials in a circle', () => {
    render(<PatientListRow name={NAME} meta={META} onPress={onPress} />);

    const box = StyleSheet.flatten(
      screen.UNSAFE_getByType(InitialsAvatar).findByType(View).props.style,
    ) as { width: number; borderRadius: number };

    expect(box.borderRadius).toBe(box.width / 2);
  });
});
