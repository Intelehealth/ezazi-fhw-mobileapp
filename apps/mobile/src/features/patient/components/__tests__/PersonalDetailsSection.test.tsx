import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PersonalDetailsSection } from '../PersonalDetailsSection';
import { NO_VALUE } from '../SummaryField';
import type { RegisteredPatientSummary } from '../../stores/useRegisteredPatient';

const onToggle = jest.fn();
const onEdit = jest.fn();

/** A row with every line filled, so an empty one on screen is a bug. */
const SUMMARY: RegisteredPatientSummary = {
  name: 'Asha Patil',
  photoPath: null,
  photoVersion: null,
  gender: 'Female',
  dateOfBirth: '28 Apr 1998',
  age: '28',
  mobileNumber: '9876543210',
  alternateMobileNumber: '9123456780',
  country: 'India',
  state: 'Maharashtra',
  district: 'Pune',
  village: 'Sinnar',
  postalCode: '411038',
  fullAddress: '12 Market Road, Sinnar, Pune, Maharashtra, 411038',
};

/**
 * Labels are stored title case and uppercased by `textTransform`, which is a
 * style — the rendered tree still carries the string table's own casing, so
 * that is what these assert against.
 */
const LABELS = [
  'Name',
  'Gender',
  'Date of Birth',
  'Age',
  'Mobile Number',
  'Alternate Mobile Number',
];

const renderSection = (patient: RegisteredPatientSummary | null, expanded = true) =>
  render(
    <PersonalDetailsSection
      patient={patient}
      expanded={expanded}
      onToggle={onToggle}
      onEdit={onEdit}
    />,
  );

describe('PersonalDetailsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders all six labels', () => {
    renderSection(SUMMARY);

    LABELS.forEach((label) => {
      expect(screen.getByText(label)).toBeTruthy();
    });
  });

  it('renders the row values', () => {
    renderSection(SUMMARY);

    expect(screen.getByText('Asha Patil')).toBeTruthy();
    expect(screen.getByText('Female')).toBeTruthy();
    expect(screen.getByText('28 Apr 1998')).toBeTruthy();
    expect(screen.getByText('28')).toBeTruthy();
    expect(screen.getByText('9876543210')).toBeTruthy();
    expect(screen.getByText('9123456780')).toBeTruthy();
    expect(screen.queryByText(NO_VALUE)).toBeNull();
  });

  /**
   * The read found nothing, or it threw — both arrive as a null row. There is
   * no branch here for it: SummaryField draws the dash itself, which is the
   * whole point of the helper moving into the leaf.
   */
  it('draws the dash in all six fields when there is no row', () => {
    renderSection(null);

    LABELS.forEach((label) => {
      expect(screen.getByText(label)).toBeTruthy();
    });

    expect(screen.getAllByText(NO_VALUE)).toHaveLength(6);
  });

  it('draws the dash for a value the user left empty', () => {
    renderSection({ ...SUMMARY, alternateMobileNumber: '' });

    expect(screen.getAllByText(NO_VALUE)).toHaveLength(1);
  });

  // It builds its own three strings off `patient.personal.title`, so the
  // accessibility label proves both the translating and the interpolation.
  it('reports its open state under its own translated title', () => {
    renderSection(SUMMARY, true);

    expect(screen.getByLabelText('Collapse Personal Details')).toBeTruthy();
  });

  it('asks to be expanded when it is collapsed', () => {
    renderSection(SUMMARY, false);

    expect(screen.getByLabelText('Expand Personal Details')).toBeTruthy();
    expect(screen.queryByText('Gender')).toBeNull();
  });

  /**
   * Edit sits INSIDE the header strip, so the one way this can break is the
   * tap reaching both handlers — the user asks to edit and the card shuts
   * under their finger. Both assertions matter; the second is the point.
   */
  it('edits without toggling when Edit is tapped', () => {
    renderSection(SUMMARY);

    fireEvent.press(screen.getByLabelText('Edit Personal Details'));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('toggles when the header is tapped', () => {
    renderSection(SUMMARY);

    fireEvent.press(screen.getByLabelText('Collapse Personal Details'));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
