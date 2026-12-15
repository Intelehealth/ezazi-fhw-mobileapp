import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PregnancyDetailsScreen } from '../PregnancyDetailsScreen';

const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack }),
}));

/** From step 1, taps Continue until step `target` shows. */
async function reachStep(target: number) {
  for (let next = 2; next <= target; next += 1) {
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText(`Step ${next} of 4`);
  }
}

describe('PregnancyDetailsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens on step 1 of 4, with Continue and no Back', () => {
    render(<PregnancyDetailsScreen />);

    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByText('Pregnancy Details')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('moves one step on with Continue and one step back with Back', async () => {
    render(<PregnancyDetailsScreen />);

    await reachStep(2);
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  });

  it('shows the review title and Start Observation on step 4', async () => {
    render(<PregnancyDetailsScreen />);

    await reachStep(4);

    expect(screen.getByText('Review pregnancy information')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start Observation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  it('leaves through the X', () => {
    render(<PregnancyDetailsScreen />);

    fireEvent.press(screen.getByLabelText('Close pregnancy details'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});
