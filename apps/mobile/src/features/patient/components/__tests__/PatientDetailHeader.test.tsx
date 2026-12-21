import '@/core/i18n';
import { Text as RNText } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PatientDetailHeader } from '../PatientDetailHeader';

const onClose = jest.fn();

const TITLE = 'Patient Registered Successfully';
const SUBTITLE = 'Patient details have been saved. Review the information or start a visit.';
const CLOSE = 'Close';

/** The popup's header: a title and a subtitle. */
const renderWithSubtitle = () =>
  render(
    <PatientDetailHeader
      title={TITLE}
      subtitle={SUBTITLE}
      onClose={onClose}
      closeAccessibilityLabel={CLOSE}
    />,
  );

/** The profile's: no `subtitle` prop at all, because that frame has none. */
const renderWithoutSubtitle = () =>
  render(
    <PatientDetailHeader
      title="Patient Profile"
      onClose={onClose}
      closeAccessibilityLabel={CLOSE}
    />,
  );

describe('PatientDetailHeader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the title it is given', () => {
    renderWithSubtitle();

    expect(screen.getByText(TITLE)).toBeTruthy();
  });

  it('renders the subtitle when there is one', () => {
    renderWithSubtitle();

    expect(screen.getByText(SUBTITLE)).toBeTruthy();
  });

  /**
   * The whole reason the prop is optional rather than an empty string. The
   * title column has `gap: 6`, so an empty `Text` where the subtitle would be
   * leaves a 6dp hole under the title on the profile — visible, and the kind
   * of thing nobody traces back to a header component.
   *
   * Counting the Text nodes is what pins it: an empty one has no text to
   * query by, so only the count can tell it from no node at all.
   */
  it('renders nothing at all where the subtitle would be', () => {
    renderWithSubtitle();
    const withSubtitle = screen.UNSAFE_queryAllByType(RNText).length;

    screen.unmount();

    renderWithoutSubtitle();
    const withoutSubtitle = screen.UNSAFE_queryAllByType(RNText).length;

    expect(screen.getByText('Patient Profile')).toBeTruthy();
    expect(withoutSubtitle).toBe(withSubtitle - 1);
  });

  it('is findable by the close label it is given', () => {
    renderWithSubtitle();

    expect(screen.getByLabelText(CLOSE)).toBeTruthy();
  });

  it('closes once when the X is tapped', () => {
    renderWithSubtitle();

    fireEvent.press(screen.getByLabelText(CLOSE));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // The profile has no subtitle and still has to be closable — the X is not
  // wired through the branch that drops it.
  it('closes from the profile header too', () => {
    renderWithoutSubtitle();

    fireEvent.press(screen.getByLabelText(CLOSE));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
