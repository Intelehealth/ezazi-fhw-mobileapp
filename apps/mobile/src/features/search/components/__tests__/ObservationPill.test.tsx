import '@/core/i18n';
import { StyleSheet, View } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { ObservationPill } from '../ObservationPill';

/** The fill of the pill's only View, which is the box itself. */
const fillColour = (): unknown =>
  StyleSheet.flatten(screen.UNSAFE_getByType(View).props.style)?.backgroundColor;

describe('ObservationPill', () => {
  // The label is the stored text, not the key: the component reads it through
  // t(), so the test file loads i18n (jest.setup.js does not).
  it('shows the due label in the due fill', () => {
    render(<ObservationPill kind="due" />);

    expect(screen.getByText('Observation Due')).toBeTruthy();
    expect(fillColour()).toBe(colors.observationDueBg);
  });

  it('shows the missed label in the missed fill', () => {
    render(<ObservationPill kind="missed" />);

    expect(screen.getByText('Observation Missed')).toBeTruthy();
    expect(fillColour()).toBe(colors.observationMissedBg);
  });

  it('shows the next label in the next fill', () => {
    render(<ObservationPill kind="next" />);

    expect(screen.getByText('Next Observation')).toBeTruthy();
    expect(fillColour()).toBe(colors.observationNextBg);
  });
});
