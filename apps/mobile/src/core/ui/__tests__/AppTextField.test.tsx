import { render, screen } from '@testing-library/react-native';

import { AppTextField } from '../AppTextField';

describe('AppTextField', () => {
  it('caps how far the phone font size can grow the typed text', () => {
    render(<AppTextField placeholder="Username" value="" onChangeText={jest.fn()} />);
    expect(screen.getByPlaceholderText('Username').props.maxFontSizeMultiplier).toBe(1.3);
  });
});
