import { fireEvent, render, screen } from '@testing-library/react-native';

import { InlinePanel } from '../InlinePanel';
import { SummaryGrid } from '../SummaryGrid';

describe('SummaryGrid', () => {
  it('draws each label over its value, two cells a row, and a half row', () => {
    render(
      <SummaryGrid
        testID="grid"
        rows={[
          [{ label: 'Mode', value: 'Normal Vaginal Delivery', testID: 'mode' }, { label: 'Outcome', value: 'Live birth' }],
          [{ label: 'Date of delivery', value: '14 Dec 2026 · 02:45 PM' }],
        ]}
      />,
    );
    expect(screen.getByTestId('mode')).toBeTruthy();
    expect(screen.getByText('Mode')).toBeTruthy();
    expect(screen.getByText('Normal Vaginal Delivery')).toBeTruthy();
    expect(screen.getByText('Live birth')).toBeTruthy();
    expect(screen.getByText('14 Dec 2026 · 02:45 PM')).toBeTruthy();
  });
});

describe('InlinePanel', () => {
  it('shows the title, the supporting line and a button that reports its press', () => {
    const onPress = jest.fn();
    render(
      <InlinePanel
        testID="panel"
        title="Set up Early Postpartum Monitoring"
        supporting="Choose who needs monitoring after delivery."
        buttonLabel="Set up Monitoring"
        onPress={onPress}
      />,
    );
    expect(screen.getByText('Set up Early Postpartum Monitoring')).toBeTruthy();
    expect(screen.getByText('Choose who needs monitoring after delivery.')).toBeTruthy();
    fireEvent.press(screen.getByTestId('panel-button'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Set up Monitoring' })).toBeTruthy();
  });
});
