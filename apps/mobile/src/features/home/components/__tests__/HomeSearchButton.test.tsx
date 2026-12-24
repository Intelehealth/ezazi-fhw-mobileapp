import '@/core/i18n';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import { HomeSearchButton } from '../HomeSearchButton';

const PLACEHOLDER = 'Search patient by name or patient ID';

describe('HomeSearchButton', () => {
  it('shows the placeholder', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    expect(screen.getByText(PLACEHOLDER)).toBeTruthy();
  });

  it('calls onPress once when it is tapped', () => {
    const onPress = jest.fn();
    render(<HomeSearchButton onPress={onPress} />);

    fireEvent.press(screen.getByTestId('home-search'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reports disabled when it has no handler', () => {
    render(<HomeSearchButton />);

    expect(screen.getByTestId('home-search').props.accessibilityState.disabled).toBe(true);
  });

  it('holds no text input, so no keyboard can open', () => {
    render(<HomeSearchButton onPress={jest.fn()} />);

    expect(screen.UNSAFE_queryAllByType(TextInput)).toHaveLength(0);
  });
});
