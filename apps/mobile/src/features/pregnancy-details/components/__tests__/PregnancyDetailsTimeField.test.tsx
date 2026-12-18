import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PregnancyDetailsTimeField } from '../PregnancyDetailsTimeField';

const onChange = jest.fn();
const LABEL = 'Admission time';
const PICKER = 'dateTimePicker'; // the jest.setup.js mock's testID
const changeEvent = { nativeEvent: { timestamp: 0, utcOffset: 0 } };

function renderField(value = '') {
  return render(
    <PregnancyDetailsTimeField
      label={LABEL}
      value={value}
      onChange={onChange}
      placeholder="00:00"
    />,
  );
}

function openPicker() {
  fireEvent.press(screen.getByRole('button', { name: LABEL }));
  return screen.getByTestId(PICKER);
}

describe('PregnancyDetailsTimeField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 5, 15, 10, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('has no picker until the field is tapped', () => {
    renderField();

    expect(screen.queryByTestId(PICKER)).toBeNull();
  });

  it('opens a 24-hour time picker set to now', () => {
    renderField();

    const picker = openPicker();

    expect(picker.props.mode).toBe('time');
    expect(picker.props.is24Hour).toBe(true);
    expect(picker.props.value).toEqual(new Date(2026, 5, 15, 10, 0));
  });

  it('stores the picked time as "HH:mm " and closes the picker', () => {
    renderField();

    fireEvent(openPicker(), 'valueChange', changeEvent, new Date(2026, 5, 15, 9, 5));

    expect(onChange).toHaveBeenCalledWith('09:05 ');
    expect(screen.queryByTestId(PICKER)).toBeNull();
  });

  it('closes on dismiss and stores nothing', () => {
    renderField();

    fireEvent(openPicker(), 'dismiss');

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByTestId(PICKER)).toBeNull();
  });

  it('shows the stored time without its trailing space', () => {
    renderField('21:30 ');

    expect(screen.getByText('21:30')).toBeTruthy();
  });

  it('shows the placeholder while empty', () => {
    renderField();

    expect(screen.getByText('00:00')).toBeTruthy();
  });
});
