import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { NO_VALUE, SummaryField } from '../SummaryField';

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
    render(<SummaryField label="Alternate Mobile Number" value="9123456780" />);

    expect(screen.getByText('Alternate Mobile Number')).toBeTruthy();
    expect(screen.queryByText('ALTERNATE MOBILE NUMBER')).toBeNull();
  });

  /**
   * The empty state is this component's, not the caller's. Both screens and
   * both section components hand the row's value straight through, so a value
   * the user never entered and a row that is not there at all arrive here as
   * '' and as undefined — and both draw the same mark.
   */
  it('draws the dash for an empty value', () => {
    render(<SummaryField label="Postal Code" value="" />);

    expect(screen.getByText(NO_VALUE)).toBeTruthy();
  });

  it('draws the dash when there is no value at all', () => {
    render(<SummaryField label="Postal Code" value={undefined} />);

    expect(screen.getByText(NO_VALUE)).toBeTruthy();
  });

  // An age of '0' is a newborn, not a missing value. This is why the check is
  // written out instead of `value || NO_VALUE` — the short form reads as a
  // falsy trap even where it behaves correctly.
  it('keeps a zero rather than treating it as empty', () => {
    render(<SummaryField label="Age" value="0" />);

    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.queryByText(NO_VALUE)).toBeNull();
  });

  /**
   * Formatting still belongs to the mapper that reads the database, not here.
   * Substituting a mark for nothing-at-all is an empty state, not formatting:
   * a date that IS there must come out in exactly its stored shape.
   */
  it('formats nothing it is given', () => {
    render(<SummaryField label="Date of Birth" value="1999-01-10" />);

    expect(screen.getByText('1999-01-10')).toBeTruthy();
    expect(screen.queryByText('10 Jan 1999')).toBeNull();
  });
});
