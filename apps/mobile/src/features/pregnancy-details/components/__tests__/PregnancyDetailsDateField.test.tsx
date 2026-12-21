import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PregnancyDetailsDateField } from '../PregnancyDetailsDateField';

const onChange = jest.fn();
const LABEL = 'Last menstrual period';

function renderField(value = '') {
  return render(
    <PregnancyDetailsDateField
      label={LABEL}
      value={value}
      onChange={onChange}
      placeholder="DD-MM-YY"
    />,
  );
}

const openPicker = () => fireEvent.press(screen.getByRole('button', { name: LABEL }));
const day = (name: string) => screen.getByRole('button', { name });

describe('PregnancyDetailsDateField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 5, 15, 10, 0));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows the stored date as DD-MM-YY', () => {
    renderField('05/06/2026');

    expect(screen.getByText('05-06-26')).toBeTruthy();
  });

  it('shows the placeholder while empty', () => {
    renderField();

    expect(screen.getByText('DD-MM-YY')).toBeTruthy();
  });

  it('stores the picked day as dd/MM/yyyy and closes the picker', () => {
    renderField();

    openPicker();
    fireEvent.press(day('10 June 2026'));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

    expect(onChange).toHaveBeenCalledWith('10/06/2026');
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
  });

  it('lets today be picked but no later day', () => {
    renderField();

    openPicker();

    expect(day('15 June 2026').props.accessibilityState.disabled).toBe(false);
    expect(day('16 June 2026').props.accessibilityState.disabled).toBe(true);
  });

  it('opens on the stored day', () => {
    renderField('05/03/2026');

    openPicker();

    expect(screen.getByText('March 2026')).toBeTruthy();
  });
});
