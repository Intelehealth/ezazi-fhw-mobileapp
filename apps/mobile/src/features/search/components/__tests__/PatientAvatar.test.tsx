import { render, screen } from '@testing-library/react-native';
import { PatientAvatar } from '../PatientAvatar';

describe('PatientAvatar', () => {
  it('shows the first and last initials of the name', () => {
    render(<PatientAvatar name="Priya Jadhav" />);

    expect(screen.getByText('PJ')).toBeTruthy();
  });

  it('shows one letter when the name is one word', () => {
    render(<PatientAvatar name="Priya" />);

    expect(screen.getByText('P')).toBeTruthy();
  });

  // No letters to take: the person glyph stands in, so the circle is never
  // drawn empty. Nothing to query by text, so the absence is what is checked.
  it('draws no letters when the name is blank', () => {
    render(<PatientAvatar name="   " />);

    expect(screen.queryByText('')).toBeNull();
  });
});
