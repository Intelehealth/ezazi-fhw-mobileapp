import '@/core/i18n';
import { Image } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { PatientIdentityCard } from '../PatientIdentityCard';

const NAME = 'Shravani Manish Lande';
const PHOTO = 'file:///patient-photos/abc.jpg';

describe('PatientIdentityCard', () => {
  it('renders the name', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

    expect(screen.getByText(NAME)).toBeTruthy();
  });

  /**
   * Decision 2 of the plan: openmrs_id is null until a push returns one, and
   * the caller passes the literal "N/A" meanwhile. The component must draw it
   * like any other id — no branch, no hidden line, no placeholder of its own.
   */
  it('renders the unavailable id as given', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

    expect(screen.getByText('N/A')).toBeTruthy();
  });

  it('renders a real id as given', () => {
    render(<PatientIdentityCard name={NAME} patientId="ID-A2309" photoPath={null} />);

    expect(screen.getByText('ID-A2309')).toBeTruthy();
  });

  // The empty state is the registry's `person` glyph, so there is no Image
  // until the patient has a photo on disk.
  it('stands the glyph in when there is no photo', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
  });

  // Asserts the whole source object, so a stray cache-buster query fails it.
  // This screen reads a path once and never rewrites it, unlike the capture
  // field on the registration step.
  it('renders the bare photo path when there is one', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={PHOTO} />);

    expect(screen.UNSAFE_getByType(Image).props.source).toEqual({ uri: PHOTO });
  });

  // The frame draws a chevron but no patient-detail destination exists for it
  // to open. A control that does nothing is worse than no control, so it must
  // stay decorative until there is somewhere to go.
  it('offers nothing to tap', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={PHOTO} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
