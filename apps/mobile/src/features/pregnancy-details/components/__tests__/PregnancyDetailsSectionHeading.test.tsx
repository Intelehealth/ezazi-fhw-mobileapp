import { View } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { PregnancyDetailsSectionHeading } from '../PregnancyDetailsSectionHeading';

function renderHeading() {
  return render(
    <PregnancyDetailsSectionHeading icon={<View testID="heading-icon" />} title="Risk factors" />,
  );
}

describe('PregnancyDetailsSectionHeading', () => {
  it('renders the icon it is given and the title as a header', () => {
    renderHeading();

    expect(screen.getByTestId('heading-icon')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Risk factors' })).toBeTruthy();
  });

  // The caps are `textTransform`, so the text a test reads keeps its case.
  it('keeps the title in the case the string table stores it', () => {
    renderHeading();

    expect(screen.queryByText('RISK FACTORS')).toBeNull();
  });
});
