import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { SummaryField } from '../SummaryField';

describe('SummaryField', () => {
  it('renders the label and the value', () => {
    render(<SummaryField label="Mobile Number" value="987454541" />);

    expect(screen.getByText('Mobile Number')).toBeTruthy();
    expect(screen.getByText('987454541')).toBeTruthy();
  });

  // The string table stores title case and `textTransform` shouts it, so the
  // text content a translation test reads is unchanged — the same rule
  // FieldLabel follows.
  it('keeps the label in the case the string table stores it', () => {
    render(<SummaryField label="Alternate Mobile Number" value="—" />);

    expect(screen.getByText('Alternate Mobile Number')).toBeTruthy();
    expect(screen.queryByText('ALTERNATE MOBILE NUMBER')).toBeNull();
  });

  // The Part A / Part B handoff contract: Part A passes an em dash for every
  // value and Part B swaps in the real one. The markup must not move, so this
  // component has to draw the placeholder like any other string.
  it('draws the placeholder em dash as an ordinary value', () => {
    render(<SummaryField label="Age" value="—" />);

    expect(screen.getByText('—')).toBeTruthy();
  });

  // Formatting belongs to the mapper that reads the database, not here. A date
  // arriving in its stored shape must come out in its stored shape.
  it('formats nothing', () => {
    render(<SummaryField label="Date of Birth" value="1999-01-10" />);

    expect(screen.getByText('1999-01-10')).toBeTruthy();
    expect(screen.queryByText('10 Jan 1999')).toBeNull();
  });
});
