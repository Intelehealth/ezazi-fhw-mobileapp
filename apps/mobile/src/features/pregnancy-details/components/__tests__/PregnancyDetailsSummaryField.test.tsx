import { render, screen } from '@testing-library/react-native';
import { NO_VALUE, PregnancyDetailsSummaryField } from '../PregnancyDetailsSummaryField';

describe('PregnancyDetailsSummaryField', () => {
  it('renders the label and the value', () => {
    render(<PregnancyDetailsSummaryField label="Bed number" value="T5" />);

    expect(screen.getByText('Bed number')).toBeTruthy();
    expect(screen.getByText('T5')).toBeTruthy();
  });

  it('keeps the label in the case the string table stores it', () => {
    render(<PregnancyDetailsSummaryField label="Hospital ID" value="H12" />);

    expect(screen.getByText('Hospital ID')).toBeTruthy();
    expect(screen.queryByText('HOSPITAL ID')).toBeNull();
  });

  it('draws the dash for an empty value', () => {
    render(<PregnancyDetailsSummaryField label="Hospital ID" value="" />);

    expect(screen.getByText(NO_VALUE)).toBeTruthy();
  });

  it('draws the dash when there is no value at all', () => {
    render(<PregnancyDetailsSummaryField label="Hospital ID" value={undefined} />);

    expect(screen.getByText(NO_VALUE)).toBeTruthy();
  });

  it('keeps a zero rather than treating it as empty', () => {
    render(<PregnancyDetailsSummaryField label="Parity / abortions" value="0" />);

    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.queryByText(NO_VALUE)).toBeNull();
  });

  it('formats nothing it is given', () => {
    render(<PregnancyDetailsSummaryField label="Last menstrual period" value="24/08/2026" />);

    expect(screen.getByText('24/08/2026')).toBeTruthy();
  });
});
