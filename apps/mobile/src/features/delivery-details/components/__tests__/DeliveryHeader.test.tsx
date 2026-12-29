import '@/core/i18n';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { useWindowDimensions } from 'react-native';
import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { DeliveryHeader } from '../DeliveryHeader';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: jest.fn() }));

describe('DeliveryHeader', () => {
  beforeEach(() => (useWindowDimensions as jest.Mock).mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 }));

  it('gives the close button a 48 dp hit area on the 8.7" tablet (visual 34 dp) and on the phone', () => {
    for (const width of [600, 360]) {
      (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1000, scale: 2, fontScale: 1 });
      const { unmount } = render(<DeliveryHeader patient={null} onClose={jest.fn()} onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()} />);
      const button = screen.getByTestId(ID.close);
      const style = StyleSheet.flatten(button.props.style);
      const slop = button.props.hitSlop as number;
      expect(style.width + 2 * slop).toBeGreaterThanOrEqual(48);
      unmount();
    }
  });

  it('shows the patient\'s name and identity line, and closes with the ✕', () => {
    const onClose = jest.fn();
    render(<DeliveryHeader patient={{ name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1', patientId: 'EZ-10517', ageText: '28 years' }} onClose={onClose} onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()} />);
    expect(screen.getByText('Priya Jadhav')).toBeTruthy();
    expect(screen.getByText('EZ-10517 · 28 years · G1')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Close delivery details' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('draws the patient name in Lato Black on the tablet and in the default Bold on the phone', () => {
    const patient = { name: 'Priya Jadhav', identityLine: 'EZ-10517 · 28 years · G1', patientId: 'EZ-10517', ageText: '28 years' };
    const nameStyle = () => StyleSheet.flatten(screen.getByText('Priya Jadhav').props.style);
    (useWindowDimensions as jest.Mock).mockReturnValue({ width: 600, height: 1000, scale: 2, fontScale: 1 });
    const tablet = render(<DeliveryHeader patient={patient} onClose={jest.fn()} onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()} />);
    expect(nameStyle()).toMatchObject({ fontFamily: 'Lato_900Black', fontWeight: 'normal' });
    tablet.unmount();
    (useWindowDimensions as jest.Mock).mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 });
    render(<DeliveryHeader patient={patient} onClose={jest.fn()} onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()} />);
    expect(nameStyle().fontFamily).not.toBe('Lato_900Black');
  });

  it('keeps its close button while the patient is still being read', () => {
    const onClose = jest.fn();
    render(<DeliveryHeader patient={null} onClose={onClose} onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()} />);
    fireEvent.press(screen.getByTestId(ID.close));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the View LCG and Postpartum Report chips like the Timeline header, and they call their handlers', () => {
    const onViewLcg = jest.fn();
    const onViewPostpartumReport = jest.fn();
    render(<DeliveryHeader patient={null} onClose={jest.fn()} onViewLcg={onViewLcg} onViewPostpartumReport={onViewPostpartumReport} />);
    expect(screen.getByText('View LCG')).toBeTruthy();
    expect(screen.getByText('Postpartum Report')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'View Labour Care Guide' }));
    fireEvent.press(screen.getByRole('button', { name: 'View Postpartum Report' }));
    expect(onViewLcg).toHaveBeenCalledTimes(1);
    expect(onViewPostpartumReport).toHaveBeenCalledTimes(1);
  });

  it('draws what it is given (the strip) inside the header', () => {
    render(
      <DeliveryHeader patient={null} onClose={jest.fn()} onViewLcg={jest.fn()} onViewPostpartumReport={jest.fn()}>
        <Text>strip</Text>
      </DeliveryHeader>,
    );
    expect(screen.getByText('strip')).toBeTruthy();
  });
});
