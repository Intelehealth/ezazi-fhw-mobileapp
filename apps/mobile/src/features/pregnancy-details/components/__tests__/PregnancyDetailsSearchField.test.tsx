import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { PregnancyDetailsSearchField } from '../PregnancyDetailsSearchField';

const onChangeText = jest.fn();
const PLACEHOLDER = 'Search risk factors';

describe('PregnancyDetailsSearchField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reports what is typed', () => {
    render(
      <PregnancyDetailsSearchField
        placeholder={PLACEHOLDER}
        value=""
        onChangeText={onChangeText}
      />,
    );

    fireEvent.changeText(screen.getByPlaceholderText(PLACEHOLDER), 'ana');

    expect(onChangeText).toHaveBeenCalledWith('ana');
  });

  it('shows the value it is given', () => {
    render(
      <PregnancyDetailsSearchField
        placeholder={PLACEHOLDER}
        value="ana"
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByPlaceholderText(PLACEHOLDER).props.value).toBe('ana');
  });

  it('draws the placeholder in the placeholder colour', () => {
    render(
      <PregnancyDetailsSearchField
        placeholder={PLACEHOLDER}
        value=""
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByPlaceholderText(PLACEHOLDER).props.placeholderTextColor).toBe(
      colors.placeholder,
    );
  });

  it('takes its accessibility name from the placeholder', () => {
    render(
      <PregnancyDetailsSearchField
        placeholder={PLACEHOLDER}
        value=""
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByLabelText(PLACEHOLDER)).toBeTruthy();
  });

  it('lets an explicit accessibility name win', () => {
    render(
      <PregnancyDetailsSearchField
        placeholder="Search and select doctor"
        accessibilityLabel="Select Primary Doctor"
        value=""
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByLabelText('Select Primary Doctor')).toBeTruthy();
  });

  it('caps how far the phone font size can grow the typed text', () => {
    render(
      <PregnancyDetailsSearchField
        placeholder={PLACEHOLDER}
        value=""
        onChangeText={onChangeText}
      />,
    );

    expect(screen.getByPlaceholderText(PLACEHOLDER).props.maxFontSizeMultiplier).toBe(1.3);
  });
});
