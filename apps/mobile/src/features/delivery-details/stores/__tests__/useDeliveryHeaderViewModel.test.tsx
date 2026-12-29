import '@/core/i18n';
import { act, renderHook } from '@testing-library/react-native';

import { onTablesChanged } from '@/core/db';
import { useDbBootstrapStore } from '@/core/session/dbBootstrap.store';

import { readDeliveryHeader, type DeliveryHeaderRow } from '../../data/deliveryHeaderReader';
import { useDeliveryHeaderViewModel } from '../useDeliveryHeaderViewModel';

jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle'), onTablesChanged: jest.fn() }));
jest.mock('../../data/deliveryHeaderReader', () => ({ readDeliveryHeader: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() } }));

const NOW = new Date('2026-10-26T10:00:00.000Z');
const ROW: DeliveryHeaderRow = {
  patientUuid: 'p1',
  openmrsId: 'EZ-10517',
  firstName: 'Priya',
  middleName: null,
  lastName: 'Jadhav',
  dateOfBirth: '1997-08-21',
  gravida: '1',
};

let tablesChanged: () => void;

describe('useDeliveryHeaderViewModel', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(NOW);
    jest.clearAllMocks();
    useDbBootstrapStore.setState({ phase: 'ready' });
    (onTablesChanged as jest.Mock).mockImplementation((_tables: unknown, listener: () => void) => {
      tablesChanged = listener;
      return jest.fn();
    });
    (readDeliveryHeader as jest.Mock).mockReturnValue(ROW);
  });
  afterEach(() => jest.useRealTimers());

  it('gives the name and the identity line Figma shows: EZ id, age, gravida', () => {
    const { result } = renderHook(() => useDeliveryHeaderViewModel('visit-1'));
    expect(readDeliveryHeader).toHaveBeenCalledWith('visit-1', 'db-handle');
    expect(result.current).toEqual({
      name: 'Priya Jadhav',
      identityLine: 'EZ-10517 · 29 years · G1',
      patientId: 'EZ-10517',
      ageText: '29 years',
    });
  });

  it('drops the age when there is no date of birth, and shows G- when no gravida is recorded', () => {
    (readDeliveryHeader as jest.Mock).mockReturnValue({ ...ROW, dateOfBirth: null, gravida: null });
    const { result } = renderHook(() => useDeliveryHeaderViewModel('visit-1'));
    expect(result.current).toEqual({ name: 'Priya Jadhav', identityLine: 'EZ-10517 · G-', patientId: 'EZ-10517', ageText: null });
  });

  it('joins the middle name only when there is one', () => {
    (readDeliveryHeader as jest.Mock).mockReturnValue({ ...ROW, middleName: 'Anil' });
    const { result } = renderHook(() => useDeliveryHeaderViewModel('visit-1'));
    expect(result.current?.name).toBe('Priya Anil Jadhav');
  });

  it('is null until the database is ready, and when the visit has no patient', () => {
    useDbBootstrapStore.setState({ phase: 'booting' as never });
    const waiting = renderHook(() => useDeliveryHeaderViewModel('visit-1'));
    expect(waiting.result.current).toBeNull();
    expect(readDeliveryHeader).not.toHaveBeenCalled();

    useDbBootstrapStore.setState({ phase: 'ready' });
    (readDeliveryHeader as jest.Mock).mockReturnValue(null);
    const none = renderHook(() => useDeliveryHeaderViewModel('visit-1'));
    expect(none.result.current).toBeNull();
  });

  it('is read again when the patient or an obs changes', () => {
    const { result } = renderHook(() => useDeliveryHeaderViewModel('visit-1'));
    (readDeliveryHeader as jest.Mock).mockReturnValue({ ...ROW, gravida: '2' });
    act(() => tablesChanged());
    expect(result.current?.identityLine).toBe('EZ-10517 · 29 years · G2');
  });
});
