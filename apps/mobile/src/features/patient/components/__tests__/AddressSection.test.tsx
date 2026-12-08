import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { AddressSection } from '../AddressSection';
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
 * Five of the six. The sixth is the full-width ADDRESS, which shares its
 * string with the section heading — see the test that counts it.
 *
 * Labels are stored title case and uppercased by `textTransform`, which is a
 * style, so the rendered tree still carries the string table's own casing.
 */
const LABELS = ['Country', 'Province/State', 'District', 'Village/Town/City', 'Postal Code'];

const renderSection = (patient: RegisteredPatientSummary | null, expanded = true) =>
  render(
    <AddressSection
      patient={patient}
      expanded={expanded}
      onToggle={onToggle}
      onEdit={onEdit}
    />,
  );

describe('AddressSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the five half-width labels', () => {
    renderSection(SUMMARY);

    LABELS.forEach((label) => {
      expect(screen.getByText(label)).toBeTruthy();
    });
  });

  /**
   * The sixth. `patientDetail.fullAddress` and `patient.address.title` are
   * both "Address", so the section heading and the full-width field share a
   * string and `getByText` would find two nodes and throw. Asserting the
   * count is what keeps this honest — drop either one and it fails.
   */
  it('renders Address twice: the section heading and the full-width field', () => {
    renderSection(SUMMARY);

    expect(screen.getAllByText('Address')).toHaveLength(2);
  });

  it('renders the row values', () => {
    renderSection(SUMMARY);

    expect(screen.getByText('India')).toBeTruthy();
    expect(screen.getByText('Maharashtra')).toBeTruthy();
    expect(screen.getByText('Pune')).toBeTruthy();
    expect(screen.getByText('Sinnar')).toBeTruthy();
    expect(screen.getByText('411038')).toBeTruthy();
    expect(screen.getByText('12 Market Road, Sinnar, Pune, Maharashtra, 411038')).toBeTruthy();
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

  // Postal code and both address lines are optional on the registration form,
  // so an empty one is the common path rather than an edge case.
  it('draws the dash for a value the user left empty', () => {
    renderSection({ ...SUMMARY, postalCode: '' });

    expect(screen.getAllByText(NO_VALUE)).toHaveLength(1);
  });

  // It builds its own three strings off `patient.address.title`, so the
  // accessibility label proves both the translating and the interpolation.
  it('reports its open state under its own translated title', () => {
    renderSection(SUMMARY, true);

    expect(screen.getByLabelText('Collapse Address')).toBeTruthy();
  });

  it('asks to be expanded when it is collapsed', () => {
    renderSection(SUMMARY, false);

    expect(screen.getByLabelText('Expand Address')).toBeTruthy();
    expect(screen.queryByText('Country')).toBeNull();
  });

  /**
   * Edit sits INSIDE the header strip, so the one way this can break is the
   * tap reaching both handlers — the user asks to edit and the card shuts
   * under their finger. Both assertions matter; the second is the point.
   */
  it('edits without toggling when Edit is tapped', () => {
    renderSection(SUMMARY);

    fireEvent.press(screen.getByLabelText('Edit Address'));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('toggles when the header is tapped', () => {
    renderSection(SUMMARY);

    fireEvent.press(screen.getByLabelText('Collapse Address'));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
