import '@/core/i18n';
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PatientListItem } from '../../domain/searchPatient.types';
import { PatientListPage } from '../PatientListPage';

const onQueryChange = jest.fn();
const onOpenPatient = jest.fn();

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PRIYA_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const MEENA_UUID = '2a4d9c70-18bb-4e32-8f61-5c0a7d3e9b14';

const ROWS: PatientListItem[] = [
  {
    uuid: PRIYA_UUID,
    name: 'Priya Jadhav',
    meta: 'ID-123 · 28 yrs · Bed 4',
    statusLine: 'Stage 1 · Active labour',
    pill: 'missed',
    dueLine: 'Due at 2:30 PM',
    search: {
      firstName: 'Priya',
      middleName: '',
      lastName: 'Jadhav',
      openmrsId: 'ID-123',
    },
  },
  {
    uuid: MEENA_UUID,
    name: 'Meena Kulkarni',
    meta: 'ID-456 · 31 yrs',
    search: {
      firstName: 'Meena',
      middleName: '',
      lastName: 'Kulkarni',
      openmrsId: 'ID-456',
    },
  },
];

const renderPage = (query = '') =>
  render(
    <PatientListPage
      rows={ROWS}
      query={query}
      onQueryChange={onQueryChange}
      onOpenPatient={onOpenPatient}
      contentBottomPadding={12}
    />,
  );

describe('PatientListPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('draws a card for every row it is given', () => {
    renderPage();

    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('Meena Kulkarni')).toBeTruthy();
  });

  // The page holds no search text of its own — it reports every keystroke and
  // shows back whatever the screen hands it.
  it('reports what is typed into its search box', () => {
    renderPage();

    fireEvent.changeText(screen.UNSAFE_getByType(TextInput), 'Pri');

    expect(onQueryChange).toHaveBeenCalledWith('Pri');
  });

  it('shows the query it is given', () => {
    renderPage('Pri');

    expect(screen.UNSAFE_getByType(TextInput).props.value).toBe('Pri');
  });

  it('opens the patient whose card was pressed', () => {
    renderPage();

    fireEvent.press(screen.getByText('Meena Kulkarni'));

    expect(onOpenPatient).toHaveBeenCalledWith(MEENA_UUID);
  });
});
