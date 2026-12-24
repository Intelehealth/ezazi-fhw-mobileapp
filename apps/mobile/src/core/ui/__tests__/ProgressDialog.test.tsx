import '@/core/i18n';
import { ActivityIndicator, Modal } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ProgressDialog } from '../ProgressDialog';

const MESSAGE = 'Syncing App..';

/** The spinner the user cannot close: no buttons, and Back does nothing. */
describe('ProgressDialog', () => {
  it('renders nothing while it is not visible', () => {
    render(<ProgressDialog visible={false} message={MESSAGE} />);

    expect(screen.queryByText(MESSAGE)).toBeNull();
  });

  it('shows the message and a spinner', () => {
    render(<ProgressDialog visible message={MESSAGE} testID="progress" />);

    expect(screen.getByText(MESSAGE)).toBeTruthy();
    expect(screen.UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('has no button', () => {
    render(<ProgressDialog visible message={MESSAGE} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('stays open on the back button', () => {
    render(<ProgressDialog visible message={MESSAGE} />);

    expect(() => fireEvent(screen.UNSAFE_getByType(Modal), 'requestClose')).not.toThrow();

    expect(screen.getByText(MESSAGE)).toBeTruthy();
  });
});
