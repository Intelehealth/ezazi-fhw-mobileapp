import '@/core/i18n';
import { Modal } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import type { ResetStatus } from '@/core/session/resetApp.store';

import { ResetAppDialogs } from '../ResetAppDialogs';
import { AppIcon } from '../icons';

const onSync = jest.fn();
const onExit = jest.fn();
const onDismiss = jest.fn();

function show(status: ResetStatus, { progress = 0, exiting = false } = {}) {
  render(
    <ResetAppDialogs
      status={status}
      progress={progress}
      exiting={exiting}
      onSync={onSync}
      onExit={onExit}
      onDismiss={onDismiss}
    />,
  );
}

/** The one open dialog: the others render nothing while their status does not match. */
function openModal(): ReactTestInstance {
  const open = screen.UNSAFE_getAllByType(Modal).filter((modal) => modal.props.visible);
  expect(open).toHaveLength(1);
  return open[0];
}

function pressBack() {
  fireEvent(openModal(), 'requestClose');
}

describe('ResetAppDialogs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const DIALOG_IDS: [ResetStatus, string][] = [
    ['asking', 'reset-app-ask'],
    ['syncing', 'reset-app-syncing'],
    ['synced', 'reset-app-synced'],
    ['syncFailed', 'reset-app-failed'],
    ['nothingToSync', 'reset-app-nothing'],
  ];

  it.each(DIALOG_IDS)('shows only its own dialog while the reset is %s', (status, testID) => {
    show(status);

    expect(screen.getByTestId(testID)).toBeTruthy();
    for (const [, other] of DIALOG_IDS) {
      if (other !== testID) expect(screen.queryByTestId(other)).toBeNull();
    }
  });

  it('draws nothing while the reset is idle', () => {
    show('idle');

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    const open = screen.UNSAFE_getAllByType(Modal).filter((modal) => modal.props.visible);
    expect(open).toHaveLength(0);
  });

  describe('Reset App?', () => {
    beforeEach(() => show('asking'));

    // Figma's note says the opposite; Reset app deletes everything (Arpan, 2026-12-29).
    it('asks with the Figma words, and says the data will be deleted', () => {
      expect(screen.getByText('Reset App?')).toBeTruthy();
      expect(
        screen.getByText(
          'All pending data will be synced before you exit the application. Please ensure you have an active internet connection.',
        ),
      ).toBeTruthy();
      expect(
        screen.getByText('Note : Patient records and app data will be deleted from this phone.'),
      ).toBeTruthy();
    });

    it('syncs on Sync & Exit', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Sync & Exit' }));

      expect(onSync).toHaveBeenCalledTimes(1);
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('closes on Go Back and on the device Back button', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Go Back' }));
      pressBack();

      expect(onDismiss).toHaveBeenCalledTimes(2);
      expect(onSync).not.toHaveBeenCalled();
    });
  });

  describe('Syncing Your Data', () => {
    it('shows the progress it is given, the note, and no buttons', () => {
      show('syncing', { progress: 0.5 });

      expect(screen.getByText('Syncing Your Data')).toBeTruthy();
      expect(screen.getByText('Please wait while we sync your pending data.')).toBeTruthy();
      expect(screen.getByText('Keep eZazi open until syncing finishes.')).toBeTruthy();
      expect(screen.getByTestId('reset-app-progress').props.accessibilityValue.now).toBe(50);
      expect(screen.queryByTestId('reset-app-syncing-confirm')).toBeNull();
    });

    it('closes on the ✕', () => {
      show('syncing');

      fireEvent.press(screen.getByTestId('reset-app-syncing-close'));

      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  describe('Data Synced Successfully', () => {
    it('leaves on Exit App', () => {
      show('synced');

      expect(
        screen.getByText(
          'All your pending data has been synced. You can now safely exit the application.',
        ),
      ).toBeTruthy();
      fireEvent.press(screen.getByRole('button', { name: 'Exit App' }));

      expect(onExit).toHaveBeenCalledTimes(1);
    });

    it('cannot be closed or tapped again while the wipe runs', () => {
      show('synced', { exiting: true });

      expect(screen.queryByTestId('reset-app-synced-close')).toBeNull();
      pressBack();
      fireEvent.press(screen.getByRole('button', { name: 'Exit App' }));

      expect(onDismiss).not.toHaveBeenCalled();
      expect(onExit).not.toHaveBeenCalled();
    });
  });

  describe('Sync Failed', () => {
    beforeEach(() => show('syncFailed'));

    it('shows the red alert and says the data is kept', () => {
      const icons = within(screen.getByTestId('reset-app-failed')).UNSAFE_getAllByType(AppIcon);
      expect(icons.find((icon) => icon.props.name === 'dangerCircle')).toBeTruthy();
      expect(
        screen.getByText(
          'Some data could not be synced. Check your internet connection and try again.',
        ),
      ).toBeTruthy();
      expect(
        screen.getByText('Pending data is kept on this device. The app has not exited.'),
      ).toBeTruthy();
    });

    it('syncs again on Retry Sync', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Retry Sync' }));

      expect(onSync).toHaveBeenCalledTimes(1);
    });

    it('closes on Cancel', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onSync).not.toHaveBeenCalled();
    });
  });

  describe('No Pending Data', () => {
    it('offers to leave, and leaves on Exit App', () => {
      show('nothingToSync');

      expect(screen.getByText('No Pending Data')).toBeTruthy();
      expect(
        screen.getByText(
          'All your data is already synced. Would you like to exit the application?',
        ),
      ).toBeTruthy();
      fireEvent.press(screen.getByRole('button', { name: 'Exit App' }));

      expect(onExit).toHaveBeenCalledTimes(1);
    });

    it('closes on Cancel', () => {
      show('nothingToSync');

      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onExit).not.toHaveBeenCalled();
    });

    it('drops Cancel and the ✕ while the wipe runs', () => {
      show('nothingToSync', { exiting: true });

      expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
      expect(screen.queryByTestId('reset-app-nothing-close')).toBeNull();
    });
  });
});
