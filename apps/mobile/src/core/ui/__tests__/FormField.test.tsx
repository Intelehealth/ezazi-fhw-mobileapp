import { StyleSheet, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { FormField } from '../FormField';

describe('FormField', () => {
  it('captions the control in capitals and shows no error line by default', () => {
    render(
      <FormField label="Companion?">
        <Text>control</Text>
      </FormField>,
    );
    expect(screen.getByText('COMPANION?')).toBeTruthy();
    expect(screen.getByText('control')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the error under the control', () => {
    render(
      <FormField label="Strength" error="Enter the strength">
        <Text>control</Text>
      </FormField>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Enter the strength')).toBeTruthy();
  });

  it('lets the caption take spare row height, so paired controls line up when one caption wraps (2026-12-14)', () => {
    render(
      <FormField label="IV infusion rate (drops/minute)">
        <Text>control</Text>
      </FormField>,
    );
    const caption = StyleSheet.flatten(screen.getByText('IV INFUSION RATE (DROPS/MINUTE)').props.style) as { flexGrow?: number };
    expect(caption.flexGrow).toBe(1);
  });
});
