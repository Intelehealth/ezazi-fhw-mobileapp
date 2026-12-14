import '@/core/i18n';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Keyboard } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { getCardLayout } from '@ezazi/clinical-rules';

import { readWriterIdentity } from '@/core/session/writerIdentity';
import { formatClockTime } from '@/core/utils/calendar';
import type { RootStackParamList } from '@/navigation/types';

import { useCardCaptureViewModel } from '../../stores/useCardCaptureViewModel';
import { CardCaptureScreen } from '../CardCaptureScreen';

jest.mock('../../stores/useCardCaptureViewModel', () => ({ useCardCaptureViewModel: jest.fn() }));
jest.mock('../../data/labourRepository', () => ({ saveCard: jest.fn() }));
jest.mock('@/core/db', () => ({ getDb: jest.fn(() => 'db-handle') }));
jest.mock('@/core/session/writerIdentity', () => ({ readWriterIdentity: jest.fn() }));
jest.mock('@/core/utils/logger', () => ({ logger: { error: jest.fn(), info: jest.fn(), debug: jest.fn() } }));

// Read through the mock: a screen file may not import the data layer, its test included.
const { saveCard } = jest.requireMock<{ saveCard: jest.Mock }>('../../data/labourRepository');

const SCHEDULED_AT = '2026-10-27T04:00:00.000Z';
const HEADER = { isSos: false, stage: 'stage1', scheduledAt: SCHEDULED_AT };
const LAYOUT = getCardLayout('Stage1_Hour1_2')!; // Baby, Labour progress, Medication, Shared decision

type BeforeRemove = (event: { preventDefault: () => void; data: { action: unknown } }) => void;

const setup = (access: 'write' | 'edit' | 'read' = 'write') => {
  let beforeRemove: BeforeRemove = () => undefined;
  const navigation = {
    addListener: jest.fn((_name: string, listener: BeforeRemove) => {
      beforeRemove = listener;
      return jest.fn();
    }),
    goBack: jest.fn(),
    dispatch: jest.fn(),
  };
  const props = {
    navigation,
    route: { key: 'CardCapture-1', name: 'CardCapture', params: { visitUuid: 'visit-1', encounterUuid: 'card-1', access } },
  } as unknown as NativeStackScreenProps<RootStackParamList, 'CardCapture'>;
  render(<CardCaptureScreen {...props} />);
  const leave = () => {
    const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
    act(() => beforeRemove(event));
    return event;
  };
  return { navigation, leave };
};

describe('CardCaptureScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (readWriterIdentity as jest.Mock).mockResolvedValue({ providerUuid: 'provider-1', creatorUuid: 'creator-1' });
  });

  it('reads the card it was opened for, and stays blank until it has loaded', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue(null);
    setup();

    expect(useCardCaptureViewModel).toHaveBeenCalledWith('card-1');
    expect(screen.queryByText(/OBSERVATION/)).toBeNull();
  });

  it('titles a timer card as scheduled, with its stage and time (Figma 251:581)', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: null, stored: [] });
    setup();

    expect(screen.getByText('SCHEDULED OBSERVATION · STAGE 1')).toBeTruthy();
    expect(screen.getByText(`Observation ${formatClockTime(SCHEDULED_AT)}`)).toBeTruthy();
  });

  it('gives an SOS card no title: it is never scheduled', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: { ...HEADER, isSos: true }, layout: null, stored: [] });
    setup();

    expect(screen.queryByText(/OBSERVATION/)).toBeNull();
  });

  it('shows the card\'s tabs, with Back only from the second tab', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    setup();

    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual([
      'Baby',
      'Labour Progress',
      'Medication',
      'Shared Decision',
    ]);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('tab', { name: 'Labour Progress' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  });

  it('saves on the last tab\'s Save (Android) and goes back to the Timeline', async () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    const { navigation } = setup();

    fireEvent.press(screen.getByRole('tab', { name: 'Shared Decision' }));
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(saveCard).toHaveBeenCalledWith(expect.objectContaining({ encounterUuid: 'card-1' }), 'db-handle');
  });

  it('a failed save says "Not saved" and keeps the card open with what was typed', async () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    saveCard.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    const { navigation } = setup();

    fireEvent.press(screen.getByRole('tab', { name: 'Shared Decision' }));
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('The observation could not be saved. Please try again.')).toBeTruthy();
    expect(navigation.goBack).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Okay' }));
    expect(screen.queryByText('Not saved')).toBeNull();
  });

  it('asks before leaving; Continue keeps the form open', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    const { leave } = setup();

    const event = leave();
    expect(event.preventDefault).toHaveBeenCalled();
    expect(screen.getByText('Are you sure you want to close patient observation?')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByText('Are you sure you want to close patient observation?')).toBeNull();
    expect(saveCard).not.toHaveBeenCalled();
  });

  it('Save & Exit saves the card, then finishes leaving', async () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    const { leave, navigation } = setup();

    leave();
    fireEvent.press(screen.getByRole('button', { name: 'Save & Exit' }));

    await waitFor(() => expect(navigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' }));
    expect(saveCard).toHaveBeenCalled();
  });

  it('shows a read-only card without asking to save; its last Next is disabled; Back on the first tab leaves', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    const { leave, navigation } = setup('read');

    const event = leave();
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(screen.queryByText('Are you sure you want to close patient observation?')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByRole('tab', { name: 'Shared Decision' }));
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(next);
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
    expect(saveCard).not.toHaveBeenCalled();
  });

  // 2026-12-11 device QA: with the soft keyboard up the bar took about 3/4 of the portrait tablet; it gives way, as on Stage 3.
  it('hides the bottom bar while the soft keyboard is open and brings it back after', () => {
    const listeners: Record<string, (() => void)[]> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, handler: () => void) => {
      (listeners[name] ??= []).push(handler);
      return { remove: jest.fn() };
    }) as never);
    const fire = (name: string) => act(() => listeners[name]?.forEach((handler) => handler()));
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    setup();

    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start video call' })).toBeTruthy();
    fire('keyboardDidShow');
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Start video call' })).toBeNull();
    expect(screen.getAllByRole('tab')).toHaveLength(4); // the form stays
    fire('keyboardDidHide');
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    jest.restoreAllMocks();
  });

  it('the leave dialog\'s message says what happens next, not the title again', () => {
    (useCardCaptureViewModel as jest.Mock).mockReturnValue({ header: HEADER, layout: LAYOUT, stored: [] });
    const { leave } = setup();
    leave();
    expect(screen.getByText('Are you sure you want to close patient observation?')).toBeTruthy();
    expect(screen.getByText('Save & Exit saves this observation and closes it. Continue keeps it open.')).toBeTruthy();
  });
});
