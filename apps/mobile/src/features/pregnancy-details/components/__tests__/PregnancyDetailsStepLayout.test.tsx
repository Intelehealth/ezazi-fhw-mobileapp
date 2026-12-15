import '@/core/i18n';
import { createRef, type RefObject } from 'react';
import { ScrollView, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { PregnancyDetailsStepLayout } from '../PregnancyDetailsStepLayout';
import type { PregnancyDetailsStepNumber } from '../PregnancyDetailsStepIndicator';

const onClose = jest.fn();

function renderLayout(
  currentStep: PregnancyDetailsStepNumber = 1,
  scrollRef?: RefObject<ScrollView | null>,
) {
  return render(
    <PregnancyDetailsStepLayout
      currentStep={currentStep}
      title="Pregnancy Details"
      subtitle="Admission, gravida, labour and risks"
      onClose={onClose}
      footer={<Text>the footer</Text>}
      scrollRef={scrollRef}
    >
      <Text>the step fields</Text>
    </PregnancyDetailsStepLayout>,
  );
}

describe('PregnancyDetailsStepLayout', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the title, the subtitle, the fields and the footer', () => {
    renderLayout();

    expect(screen.getByText('Pregnancy Details')).toBeTruthy();
    expect(screen.getByText('Admission, gravida, labour and risks')).toBeTruthy();
    expect(screen.getByText('the step fields')).toBeTruthy();
    expect(screen.getByText('the footer')).toBeTruthy();
  });

  it('counts the step out of four', () => {
    renderLayout(3);

    expect(screen.getByText('Step 3 of 4')).toBeTruthy();
  });

  it('reports the X to the screen and does nothing else', () => {
    renderLayout();

    fireEvent.press(screen.getByRole('button', { name: 'Close pregnancy details' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('hands the screen its ScrollView through scrollRef', () => {
    const ref = createRef<ScrollView>();
    renderLayout(1, ref);

    expect(ref.current).not.toBeNull();
  });

  it('shows the step indicator under the title', () => {
    renderLayout(2);

    expect(screen.getByText('1. Admission')).toBeTruthy();
    expect(screen.getByText('4. Review')).toBeTruthy();
    expect(screen.getByTestId('pregnancy-details-step-bar-2')).toBeTruthy();
  });
});
