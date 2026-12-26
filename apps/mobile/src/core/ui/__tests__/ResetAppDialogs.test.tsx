import '@/core/i18n';
import { Modal, Text as RNText } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import type { ResetStatus } from '@/core/session/resetApp.store';

import { ResetAppDialogs } from '../ResetAppDialogs';
import { AppIcon } from '../icons';

const onConfirm = jest.fn();
const onDismiss = jest.fn();

function show(status: ResetStatus) {
  render(<ResetAppDialogs status={status} onConfirm={onConfirm} onDismiss={onDismiss} />);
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
    ['offline', 'reset-app-offline'],
    ['sendFailed', 'reset-app-send-failed'],
    ['confirming', 'reset-app-confirm'],
    ['sending', 'reset-app-sending'],
    ['resetting', 'reset-app-resetting'],
  ];

  it.each(DIALOG_IDS)('shows only its own dialog while the reset is %s', (status, testID) => {
    show(status);

    expect(screen.getByTestId(testID)).toBeTruthy();
    for (const [, other] of DIALOG_IDS) {
      if (other !== testID) expect(screen.queryByTestId(other)).toBeNull();
    }
  });

  it('asks the are-you-sure question in the warning tone', () => {
    show('confirming');

    const icons = within(screen.getByTestId('reset-app-confirm')).UNSAFE_getAllByType(AppIcon);
    expect(icons.find((icon) => icon.props.name === 'dangerCircle')).toBeTruthy();
  });

  it('draws nothing while the reset is idle', () => {
    show('idle');

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.UNSAFE_getAllByType(Modal).filter((modal) => modal.props.visible)).toHaveLength(0);
  });

  describe('offline', () => {
    beforeEach(() => show('offline'));

    it('shows the network error', () => {
      expect(screen.getByText('Network Error')).toBeTruthy();
      expect(
        screen.getByText('You are not connected to the internet. Please try again later.'),
      ).toBeTruthy();
    });

    it('closes on OK', () => {
      fireEvent.press(screen.getByRole('button', { name: 'OK' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('closes on Cancel', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('closes on the back button', () => {
      pressBack();

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  describe('sendFailed', () => {
    beforeEach(() => show('sendFailed'));

    it('shows the sync failure', () => {
      expect(screen.getByText('Error')).toBeTruthy();
      expect(screen.getByText('Sync Failed! Please try again later.')).toBeTruthy();
    });

    it('closes on OK', () => {
      fireEvent.press(screen.getByRole('button', { name: 'OK' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('closes on Cancel', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('closes on the back button', () => {
      pressBack();

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  describe('confirming', () => {
    beforeEach(() => show('confirming'));

    it('asks the question, with no title', () => {
      const card = within(screen.getByTestId('reset-app-confirm'));

      expect(card.getByText('Are you sure you want to reset app?')).toBeTruthy();

      // Every string drawn inside the card, each counted once in case a label is drawn by nested Text.
      const drawn = card.UNSAFE_getAllByType(RNText).flatMap((text) => {
        const children: unknown = text.props.children;
        return (Array.isArray(children) ? children : [children]).filter(
          (child): child is string => typeof child === 'string',
        );
      });

      expect([...new Set(drawn)].sort()).toEqual(
        ['Are you sure you want to reset app?', 'Cancel', 'Yes'].sort(),
      );
    });

    it('resets on Yes', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

      expect(onConfirm).toHaveBeenCalledTimes(1);
      expect(onDismiss).not.toHaveBeenCalled();
    });

    it('closes on Cancel without resetting', () => {
      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it('closes on the back button without resetting', () => {
      pressBack();

      expect(onDismiss).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  describe('sending', () => {
    beforeEach(() => show('sending'));

    it('shows the spinner with no button', () => {
      expect(screen.getByText('Syncing App..')).toBeTruthy();
      expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('ignores the back button', () => {
      pressBack();

      expect(onDismiss).not.toHaveBeenCalled();
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });

  describe('resetting', () => {
    beforeEach(() => show('resetting'));

    it('shows the spinner with no button', () => {
      expect(screen.getByText('Resetting App')).toBeTruthy();
      expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('ignores the back button', () => {
      pressBack();

      expect(onDismiss).not.toHaveBeenCalled();
      expect(onConfirm).not.toHaveBeenCalled();
    });
  });
});
