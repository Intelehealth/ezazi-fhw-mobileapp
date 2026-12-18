import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Text } from '../Text';

const faceOf = (label: string): string | undefined =>
  StyleSheet.flatten(screen.getByText(label).props.style)?.fontFamily;

describe('Text', () => {
  it('renders weight 900 as Lato Black', () => {
    render(<Text style={{ fontWeight: '900' }}>A</Text>);

    expect(faceOf('A')).toBe('Lato_900Black');
  });

  it('renders weight 700 as Lato Bold', () => {
    render(<Text style={{ fontWeight: '700' }}>A</Text>);

    expect(faceOf('A')).toBe('Lato_700Bold');
  });

  it('renders weight 500 as Lato Bold', () => {
    render(<Text style={{ fontWeight: '500' }}>A</Text>);

    expect(faceOf('A')).toBe('Lato_700Bold');
  });

  it('renders no weight as Lato Regular', () => {
    render(<Text>A</Text>);

    expect(faceOf('A')).toBe('Lato_400Regular');
  });

  it("keeps a caller's own fontFamily", () => {
    render(<Text style={{ fontFamily: 'DMSans_500Medium' }}>A</Text>);

    expect(faceOf('A')).toBe('DMSans_500Medium');
  });
});
