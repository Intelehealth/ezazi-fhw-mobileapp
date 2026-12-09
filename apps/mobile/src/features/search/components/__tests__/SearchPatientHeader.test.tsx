import { fireEvent, render, screen } from '@testing-library/react-native';
import { SearchPatientHeader } from '../SearchPatientHeader';

const onBack = jest.fn();

const TITLE = 'Patients';
const SUBTITLE = 'Find and manage patients across different stages of care.';
const BACK = 'Go back';

/** Every string arrives ready, so the test writes them itself. */
const renderHeader = () =>
  render(
    <SearchPatientHeader
      title={TITLE}
      subtitle={SUBTITLE}
      onBack={onBack}
      backAccessibilityLabel={BACK}
    />,
  );

describe('SearchPatientHeader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the title and the subtitle it is given', () => {
    renderHeader();

    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.getByText(SUBTITLE)).toBeTruthy();
  });

  // The button holds no glyph text, so the label it is handed is the only way
  // to reach it — on screen and here.
  it('goes back once when the back button is pressed', () => {
    renderHeader();

    fireEvent.press(screen.getByLabelText(BACK));

    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
