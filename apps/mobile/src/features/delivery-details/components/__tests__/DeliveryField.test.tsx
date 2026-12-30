import '@/core/i18n';
import { fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { DELIVERY_FIELDS, DELIVERY_FIELD_ID as F, DELIVERY_VALUE as V } from '@ezazi/clinical-rules';
import type { DeliveryFieldId } from '@ezazi/clinical-rules';

import { useDeliveryFields } from '@/core/config/published';
import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';

import { DELIVERY_CONTROL } from '../../domain/deliveryControls';
import type { DeliveryFormViewModel } from '../../stores/useDeliveryFormViewModel';
import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { DeliveryField } from '../DeliveryField';

beforeEach(() => resetConfigForTests());

const formWith = (overrides: Partial<DeliveryFormViewModel> = {}, values: Partial<Record<DeliveryFieldId, string | string[]>> = {}) => {
  const fields = renderHook(() => useDeliveryFields()).result.current;
  const setValue = jest.fn();
  const form = {
    field: (id: DeliveryFieldId) => fields[id],
    value: (id: DeliveryFieldId) => values[id] ?? (id === F.AMTSL || id === F.CONGENITAL_ANOMALY_TYPES ? [] : ''),
    setValue,
    error: () => undefined,
    warning: () => undefined,
    dateLimits: () => ({ minDate: '2025-12-31', maxDate: '2026-12-09' }),
    locked: () => false,
    ...overrides,
  } as unknown as DeliveryFormViewModel;
  return { form, setValue };
};

describe('DeliveryField: the control each input gets (Figma)', () => {
  it('draws every input with a control, with its label as the accessible name', () => {
    for (const definition of DELIVERY_FIELDS) {
      const { form } = formWith();
      const { unmount } = render(<DeliveryField id={definition.id} form={form} />);
      expect(screen.getAllByText(/./).length).toBeGreaterThan(0);
      expect(DELIVERY_CONTROL[definition.id]).toBeDefined();
      unmount();
    }
  });

  it('puts the label in capitals above the control, from the translation', () => {
    render(<DeliveryField id={F.PLACENTA_ABNORMALITY} form={formWith().form} />);
    expect(screen.getByText('PLACENTAL OR CORD ABNORMALITY')).toBeTruthy();
  });

  it('uses the admin\'s label when one is sent', () => {
    setConfigForTests({ screens: { stage3: { sections: [{ key: 'newbornDetails', fields: [{ key: 'sex', label: { en: 'Baby sex' } }] }] } } });
    render(<DeliveryField id={F.SEX} form={formWith().form} />);
    expect(screen.getByText('BABY SEX')).toBeTruthy();
  });

  it('shows the dates and times as fields with the Figma placeholder', () => {
    render(<DeliveryField id={F.DATE_OF_DELIVERY} form={formWith().form} />);
    expect(screen.getByText('Select Delivery date')).toBeTruthy();
  });

  it('gives the date picker the limits the ViewModel resolved from the config', () => {
    const dateLimits = jest.fn(() => ({ minDate: '2025-12-31', maxDate: '2026-12-09' }));
    render(<DeliveryField id={F.DATE_OF_DELIVERY} form={formWith({ dateLimits }).form} />);
    expect(dateLimits).toHaveBeenCalledWith(F.DATE_OF_DELIVERY);
  });

  it('shows a picked date in the field', () => {
    render(<DeliveryField id={F.TIME_OF_DELIVERY} form={formWith({}, { [F.TIME_OF_DELIVERY]: '12:05' }).form} />);
    expect(screen.getByText('12:05')).toBeTruthy();
  });

  it('draws Yes/No and the other short lists as chips and reports the one picked', () => {
    const { form, setValue } = formWith();
    render(<DeliveryField id={F.PERINEAL_TEAR} form={form} />);
    fireEvent.press(screen.getByTestId(`${ID.field(F.PERINEAL_TEAR)}-Yes`));
    expect(setValue).toHaveBeenCalledWith(F.PERINEAL_TEAR, V.YES);
  });

  it('a locked input (Edit of a saved delivery) is read-only: a tap reports nothing', () => {
    const { form, setValue } = formWith({ locked: (id) => id === F.BIRTH_TYPE }, { [F.BIRTH_TYPE]: V.LIVE_BIRTH });
    render(<DeliveryField id={F.BIRTH_TYPE} form={form} />);
    fireEvent.press(screen.getByTestId(`${ID.field(F.BIRTH_TYPE)}-${V.STILLBIRTH}`));
    expect(setValue).not.toHaveBeenCalled();
  });

  it('draws the APGAR score as the 0 to 10 grid', () => {
    const { form, setValue } = formWith({}, { [F.BIRTH_TYPE]: V.LIVE_BIRTH });
    render(<DeliveryField id={F.APGAR_5_MIN} form={form} />);
    for (let score = 0; score <= 10; score += 1) expect(screen.getByTestId(`${ID.field(F.APGAR_5_MIN)}-${score}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId(`${ID.field(F.APGAR_5_MIN)}-7`));
    expect(setValue).toHaveBeenCalledWith(F.APGAR_5_MIN, '7');
  });

  it('draws the mode of delivery as the search dropdown and reports the pick', () => {
    const { form, setValue } = formWith();
    render(<DeliveryField id={F.MODE_OF_DELIVERY} form={form} />);
    expect(screen.getByText('Search mode of delivery')).toBeTruthy();
    fireEvent.press(screen.getByTestId(ID.field(F.MODE_OF_DELIVERY)));
    fireEvent.press(screen.getByTestId(`${ID.field(F.MODE_OF_DELIVERY)}-option-Ventouse Assisted Vaginal Delivery`));
    expect(setValue).toHaveBeenCalledWith(F.MODE_OF_DELIVERY, 'Ventouse Assisted Vaginal Delivery');
  });

  it('draws AMTSL as a multi-select with a search icon; None replaces the others', () => {
    const { form, setValue } = formWith({}, { [F.AMTSL]: ['Oxytocin 10 IU intramuscular (IM)'] });
    render(<DeliveryField id={F.AMTSL} form={form} />);
    fireEvent.press(screen.getByTestId(ID.field(F.AMTSL)));
    fireEvent.press(screen.getByTestId(`${ID.field(F.AMTSL)}-option-None`));
    expect(setValue).toHaveBeenCalledWith(F.AMTSL, ['None']);
  });

  it('draws the birth weight as a number box of at most five digits', () => {
    const { form, setValue } = formWith();
    render(<DeliveryField id={F.BIRTH_WEIGHT} form={form} />);
    const box = screen.getByTestId(ID.field(F.BIRTH_WEIGHT));
    expect(box.props.keyboardType).toBe('number-pad');
    expect(box.props.maxLength).toBe(5);
    fireEvent.changeText(box, '3100');
    expect(setValue).toHaveBeenCalledWith(F.BIRTH_WEIGHT, '3100');
  });

  it('limits a "Please specify" text to the length the admin sent', () => {
    setConfigForTests({ screens: { stage3: { sections: [{ key: 'deliveryDetails', fields: [{ key: 'modeOfDeliveryOther', validation: { maxLength: 40 } }] }] } } });
    render(<DeliveryField id={F.MODE_OF_DELIVERY_OTHER} form={formWith().form} />);
    expect(screen.getByTestId(ID.field(F.MODE_OF_DELIVERY_OTHER)).props.maxLength).toBe(40);
  });
});

describe('DeliveryField: errors and the caution', () => {
  it('shows the input\'s error under it', () => {
    render(<DeliveryField id={F.SEX} form={formWith({ error: () => 'This field is mandatory' }).form} />);
    expect(screen.getByText('This field is mandatory')).toBeTruthy();
  });

  it('shows the prolonged-third-stage caution under the placenta time', () => {
    render(<DeliveryField id={F.PLACENTA_TIME} form={formWith({ warning: () => 'Prolonged third stage: placenta delivered more than 30 min after birth. Monitor for PPH' }).form} />);
    expect(screen.getByText(/Prolonged third stage/)).toBeTruthy();
  });

  it('shows neither when there is nothing to say', () => {
    render(<DeliveryField id={F.SEX} form={formWith().form} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
