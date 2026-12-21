import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { PregnancyDetailsStepIndicator } from '../PregnancyDetailsStepIndicator';

// The real hook, with the phone / tablet split pinned where a case needs it.
let mockIsTablet: boolean | undefined;
jest.mock('@/core/ui/hooks/useResponsive', () => {
  const actual = jest.requireActual('@/core/ui/hooks/useResponsive');
  return {
    useResponsive: () => {
      const real = actual.useResponsive();
      return mockIsTablet === undefined ? real : { ...real, isTablet: mockIsTablet };
    },
  };
});

const LABELS = ['1. Admission', '2. Obstetric history', '3. Labour details', '4. Review'];

const barColor = (step: number) =>
  StyleSheet.flatten(screen.getByTestId(`pregnancy-details-step-bar-${step}`).props.style)
    .backgroundColor;
const labelColor = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style).color;

describe('PregnancyDetailsStepIndicator', () => {
  afterEach(() => {
    mockIsTablet = undefined;
  });

  it.each([
    ['a phone', false, 2],
    ['a tablet', true, 1],
  ])('on %s, lets a label take %s lines', (_, tablet, lines) => {
    mockIsTablet = tablet;
    render(<PregnancyDetailsStepIndicator currentStep={2} />);

    expect(screen.getByText('2. Obstetric history').props.numberOfLines).toBe(lines);
  });

  it('labels all four steps', () => {
    render(<PregnancyDetailsStepIndicator currentStep={1} />);

    LABELS.forEach((label) => expect(screen.getByText(label)).toBeTruthy());
  });

  it('fills the bars up to the current step', () => {
    render(<PregnancyDetailsStepIndicator currentStep={2} />);

    expect([1, 2, 3, 4].map((step) => barColor(step))).toEqual([
      colors.primary,
      colors.primary,
      colors.borderFigma,
      colors.borderFigma,
    ]);
  });

  it('draws the fourth bar in the darker text colour on Review', () => {
    render(<PregnancyDetailsStepIndicator currentStep={4} />);

    expect([1, 2, 3, 4].map((step) => barColor(step))).toEqual([
      colors.primary,
      colors.primary,
      colors.primary,
      colors.primaryTextFigma,
    ]);
  });

  it('darkens only the current label', () => {
    render(<PregnancyDetailsStepIndicator currentStep={3} />);

    expect(labelColor('3. Labour details')).toBe(colors.primaryTextFigma);
    expect(labelColor('1. Admission')).toBe(colors.registrationSubtitle);
    expect(labelColor('4. Review')).toBe(colors.registrationSubtitle);
  });
});
