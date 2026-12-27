import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SearchField } from '../SearchField';

const onChangeText = jest.fn();

describe('SearchField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // There is no placeholder and no label, so the input has nothing to be
  // queried by — its type is what finds it.
  it('reports what is typed into it', () => {
    render(<SearchField value="" onChangeText={onChangeText} />);

    fireEvent.changeText(screen.UNSAFE_getByType(TextInput), 'Pri');

    expect(onChangeText).toHaveBeenCalledWith('Pri');
  });

  it('shows the value it is given', () => {
    render(<SearchField value="Pri" onChangeText={onChangeText} />);

    expect(screen.UNSAFE_getByType(TextInput).props.value).toBe('Pri');
  });

  // The Figma frame has none, and a placeholder would read as a typed value
  // against this fill.
  it('draws no placeholder', () => {
    render(<SearchField value="" onChangeText={onChangeText} />);

    expect(screen.UNSAFE_getByType(TextInput).props.placeholder).toBeUndefined();
  });

  it('caps how far the phone font size can grow the typed text', () => {
    render(<SearchField value="" onChangeText={onChangeText} />);

    expect(screen.UNSAFE_getByType(TextInput).props.maxFontSizeMultiplier).toBe(1.3);
  });
});
