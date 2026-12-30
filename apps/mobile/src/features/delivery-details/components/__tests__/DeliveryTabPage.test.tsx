import '@/core/i18n';
import { ScrollView } from 'react-native';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { DELIVERY_FIELD_ID as F, DELIVERY_SECTION_ID as S, getDeliverySectionFields } from '@ezazi/clinical-rules';
import type { DeliveryFieldId, DeliverySectionId } from '@ezazi/clinical-rules';

import { useDeliveryFields } from '@/core/config/published';
import { resetConfigForTests } from '@/core/config/published/testing';

import type { DeliveryFormViewModel } from '../../stores/useDeliveryFormViewModel';
import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { DeliveryTabPage } from '../DeliveryTabPage';

beforeEach(() => resetConfigForTests());

const formShowing = (tab: DeliverySectionId, shown?: DeliveryFieldId[]) => {
  const fields = renderHook(() => useDeliveryFields()).result.current;
  return {
    field: (id: DeliveryFieldId) => fields[id],
    value: () => '',
    setValue: jest.fn(),
    error: () => undefined,
    warning: () => undefined,
    dateLimits: () => ({ minDate: null, maxDate: null }),
    locked: () => false,
    visibleFieldsOf: () => shown ?? getDeliverySectionFields(tab).filter((field) => !field.visibleWhen).map((field) => field.id),
    focusRequest: null,
  } as unknown as DeliveryFormViewModel;
};

describe('DeliveryTabPage', () => {
  it('draws the inputs the ViewModel says are shown, and no others', () => {
    render(<DeliveryTabPage tab={S.WOMEN_DELIVERY} form={formShowing(S.WOMEN_DELIVERY)} />);
    for (const id of [F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.MODE_OF_DELIVERY]) expect(screen.getByTestId(ID.field(id))).toBeTruthy();
    expect(screen.getByTestId(`${ID.field(F.PERINEAL_TEAR)}-Yes`)).toBeTruthy();
    expect(screen.queryByTestId(ID.field(F.PERINEAL_TEAR_DEGREE))).toBeNull();
    expect(screen.queryByTestId(ID.field(F.MODE_OF_DELIVERY_OTHER))).toBeNull();
  });

  it('draws a date and its time in one row, the time alone when its date is not shown', () => {
    render(<DeliveryTabPage tab={S.PLACENTA_AND_MEMBRANES} form={formShowing(S.PLACENTA_AND_MEMBRANES, [F.PLACENTA_STATUS, F.PLACENTA_DATE, F.PLACENTA_TIME])} />);
    expect(screen.getByTestId(ID.field(F.PLACENTA_DATE))).toBeTruthy();
    expect(screen.getByTestId(ID.field(F.PLACENTA_TIME))).toBeTruthy();
  });

  it('still draws an input whose pair partner is hidden', () => {
    render(<DeliveryTabPage tab={S.PLACENTA_AND_MEMBRANES} form={formShowing(S.PLACENTA_AND_MEMBRANES, [F.PLACENTA_TIME])} />);
    expect(screen.getByTestId(ID.field(F.PLACENTA_TIME))).toBeTruthy();
    expect(screen.queryByTestId(ID.field(F.PLACENTA_DATE))).toBeNull();
  });

  it('draws the newborn tab\'s inputs in Android\'s order', () => {
    const shown = [F.BIRTH_TYPE, F.SEX, F.BIRTH_WEIGHT, F.GESTATION, F.CONGENITAL_ANOMALY];
    render(<DeliveryTabPage tab={S.NEWBORN_DETAILS} form={formShowing(S.NEWBORN_DETAILS, shown)} />);
    const order = ['TYPE OF BIRTH', 'SEX', 'BIRTH WEIGHT (IN GRAMS)', 'GESTATION (WEEKS)', 'CONGENITAL ANOMALIES'];
    const labels = screen.getAllByText(/^[A-Z][A-Z ()]+$/).map((node) => node.props.children as string).filter((text) => order.includes(text));
    expect(labels).toEqual(order);
  });

  it('scrolls to an input by adding up the card, the rows block, the date|time row and the input\'s own position', () => {
    const scrollTo = jest.fn();
    const spy = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, 'scrollTo').mockImplementation(scrollTo);
    const shown = [F.DATE_OF_DELIVERY, F.TIME_OF_DELIVERY, F.MODE_OF_DELIVERY];
    const layout = (id: string, y: number) => fireEvent(screen.getByTestId(id), 'layout', { nativeEvent: { layout: { x: 0, y, width: 100, height: 50 } } });
    const base = formShowing(S.WOMEN_DELIVERY, shown);
    const { rerender } = render(<DeliveryTabPage tab={S.WOMEN_DELIVERY} form={base} />);
    layout(ID.tabCard, 16); // the card sits below the page's top padding
    layout(ID.tabRows, 17); // phone card: 1 border + 16 padding
    layout(ID.tabRow(F.DATE_OF_DELIVERY), 0);
    layout(ID.fieldSlot(F.TIME_OF_DELIVERY), 0); // second of a pair: top of its row
    layout(ID.fieldSlot(F.MODE_OF_DELIVERY), 100); // after the pair row, inside the rows block
    act(() => rerender(<DeliveryTabPage tab={S.WOMEN_DELIVERY} form={{ ...base, focusRequest: { id: F.MODE_OF_DELIVERY, seq: 1 } }} />));
    // 16 + 17 + 100 - 16 (the margin kept above the input)
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 117, animated: true });
    layout(ID.tabRow(F.DATE_OF_DELIVERY), 40); // the pair row is not the first row now
    act(() => rerender(<DeliveryTabPage tab={S.WOMEN_DELIVERY} form={{ ...base, focusRequest: { id: F.TIME_OF_DELIVERY, seq: 2 } }} />));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 16 + 17 + 40 + 0 - 16, animated: true });
    spy.mockRestore();
  });
});
