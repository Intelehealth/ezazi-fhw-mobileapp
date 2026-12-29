import '@/core/i18n';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ScrollView, Vibration } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';

import { useTimelineViewModel } from '../../stores/useTimelineViewModel';
import { LABOUR_TEST_IDS } from '../../testIds';
import { TimelineScreen } from '../TimelineScreen';

jest.mock('../../stores/useTimelineViewModel', () => ({ useTimelineViewModel: jest.fn() }));
jest.mock('../../stores/usePatientHeaderViewModel', () => ({ usePatientHeaderViewModel: () => ({ name: 'Shravani' }) }));

const captureSos = jest.fn();
const startStage2 = jest.fn();
const endStage1 = jest.fn();
const endStage2 = jest.fn();
const navigate = jest.fn();
const popTo = jest.fn();
const focusListeners: (() => void)[] = [];
const addListener = jest.fn((event: string, listener: () => void) => {
  if (event === 'focus') focusListeners.push(listener);
  return jest.fn();
});
const props = {
  navigation: { navigate, popTo, addListener },
  route: { key: 'Timeline-1', name: 'Timeline', params: { visitUuid: 'visit-1' } },
} as unknown as NativeStackScreenProps<RootStackParamList, 'Timeline'>;

const viewModel = {
  checkpoints: [],
  activeStage: 'stage1' as const,
  captureSos,
  startStage2,
  endStage: 'stage1' as 'stage1' | 'stage2' | null,
  visitComplete: false,
  isVisitHolder: true,
  sosAvailable: true,
  outcome: null as null | { outcome: string; hasMotherDeceased: boolean; motherDeceasedReason: string | null; otherComment: string | null },
  endStage1,
  endStage2,
};
const COMPLETED = { kind: 'completeVisit', visitCompleteTime: 't', obs: [] };

describe('TimelineScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useTimelineViewModel as jest.Mock).mockReturnValue(viewModel);
  });

  it('reads the visit it was opened for, and stays blank until it has loaded', () => {
    (useTimelineViewModel as jest.Mock).mockReturnValue(null);
    render(<TimelineScreen {...props} />);

    expect(useTimelineViewModel).toHaveBeenCalledWith('visit-1');
    expect(screen.queryByText('STAGE 1')).toBeNull();
  });

  it('shows the stage heading; the patient app bar is the navigator\'s, not the screen\'s', () => {
    render(<TimelineScreen {...props} />);

    expect(screen.getByText('STAGE 1')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close timeline' })).toBeNull();
  });

  it('opens scrolled to the due card, once (audit M6)', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined);
    const at = new Date().toISOString();
    (useTimelineViewModel as jest.Mock).mockReturnValue({
      ...viewModel,
      checkpoints: [
        { id: 'c1', encounterUuid: 'card-1', scheduledAt: at, status: 'completed', access: 'read' },
        { id: 'c2', encounterUuid: 'card-2', scheduledAt: at, status: 'dueNow', access: 'write' },
      ],
    });
    render(<TimelineScreen {...props} />);
    const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 400, height: 120 } } });

    fireEvent(screen.getByTestId('timeline-card-c1'), 'layout', layout(0));
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId('timeline-card-c2'), 'layout', layout(900));
    expect(scrollTo).toHaveBeenCalledWith({ y: expect.any(Number), animated: false });
    expect((scrollTo.mock.calls[0][0] as { y: number }).y).toBeGreaterThan(800);

    fireEvent(screen.getByTestId('timeline-card-c2'), 'layout', layout(950));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    scrollTo.mockRestore();
  });

  it('puts a stage heading over the first card of each stage; an SOS card stays under its stage', () => {
    const at = new Date().toISOString();
    (useTimelineViewModel as jest.Mock).mockReturnValue({
      ...viewModel,
      activeStage: 'stage2',
      checkpoints: [
        { id: 'a', cardName: 'Stage1_Hour1_1', scheduledAt: at, status: 'completed', access: 'read' },
        { id: 's', isSos: true, scheduledAt: at, status: 'completed', access: 'read' },
        { id: 'b', cardName: 'Stage2_Hour1_1', scheduledAt: at, status: 'dueNow', access: 'write' },
      ],
    });
    render(<TimelineScreen {...props} />);

    expect(screen.getByText('STAGE 1')).toBeTruthy();
    expect(screen.getByText('STAGE 2')).toBeTruthy();
    expect(screen.getAllByText(/^STAGE /)).toHaveLength(2);
  });

  it('opens the due card for capture from Record Now', () => {
    (useTimelineViewModel as jest.Mock).mockReturnValue({
      ...viewModel,
      checkpoints: [
        { id: 'c1', encounterUuid: 'card-1', scheduledAt: new Date().toISOString(), status: 'dueNow', access: 'write' },
      ],
    });
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'Record Now' }));

    expect(navigate).toHaveBeenCalledWith('CardCapture', { visitUuid: 'visit-1', encounterUuid: 'card-1', access: 'write' });
  });

  it('captures an SOS only after its confirm', () => {
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'Send SOS alert' }));
    expect(screen.getByText('SOS Data Entry!')).toBeTruthy();
    expect(captureSos).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));
    expect(captureSos).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('SOS Data Entry!')).toBeNull();
  });

  it('SOS vibrates for a second as Android, and is disabled while it cannot be captured', () => {
    const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    const { rerender } = render(<TimelineScreen {...props} />);
    fireEvent.press(screen.getByRole('button', { name: 'Send SOS alert' }));
    expect(vibrate).toHaveBeenCalledWith(1000);
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    (useTimelineViewModel as jest.Mock).mockReturnValue({ ...viewModel, sosAvailable: false });
    rerender(<TimelineScreen {...props} />);
    const sos = screen.getByRole('button', { name: 'Send SOS alert' });
    expect(sos.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(sos);
    expect(screen.queryByText('SOS Data Entry!')).toBeNull();
    vibrate.mockRestore();
  });

  it('writes nothing when the SOS confirm is cancelled', () => {
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'Send SOS alert' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(captureSos).not.toHaveBeenCalled();
    expect(screen.queryByText('SOS Data Entry!')).toBeNull();
  });

  const s1 = (id: string) => screen.getByTestId(`end-stage1-option-${id}`);
  const s2 = (id: string) => screen.getByTestId(`end-stage2-option-${id}`);
  const S1_IDS = ['moveToStage2', 'referOtherHospital', 'selfDischarge', 'shiftToCSection', 'referToIcu', 'motherDeath'];
  const S2_IDS = ['stage3EarlyPostpartum', 'referOtherHospital', 'selfDischarge', 'shiftToCSection', 'referToIcu', 'motherDeath'];
  const stage2VM = () => (useTimelineViewModel as jest.Mock).mockReturnValue({ ...viewModel, activeStage: 'stage2', endStage: 'stage2' });

  it('End First Stage opens the Figma choices with nothing picked (Android); Move to Stage 2 then asks, and starts Stage 2 on Yes', async () => {
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
    expect(screen.getByText('Complete Stage 1?')).toBeTruthy();
    expect(screen.getByText('OTHER OUTCOMES - THESE END THE VISIT')).toBeTruthy();
    ['Move to Stage 2', 'Refer to other Hospital', 'Self discharge against Medical Advice', 'Shift to C-Section',
      'Refer to high dependency unit/ICU', 'Maternal Mortality'].forEach((label) => expect(screen.getAllByText(label).length).toBeGreaterThan(0));
    S1_IDS.forEach((id) => expect(s1(id).props.accessibilityState.selected).toBe(false));
    expect(screen.queryByTestId('end-stage1-banner')).toBeNull();

    // 2026-12-14: Confirm with nothing picked says Android's "Please select item" and hands nothing on.
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Please select item')).toBeTruthy();
    expect(screen.getByText('Complete Stage 1?')).toBeTruthy();
    expect(screen.queryByText('Are you sure you want to Complete Stage 1?')).toBeNull();

    fireEvent.press(s1('moveToStage2'));
    expect(screen.queryByText('Please select item')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Move to Stage 2' }));
    expect(await screen.findByText('Are you sure you want to Complete Stage 1?')).toBeTruthy();
    expect(startStage2).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));
    expect(startStage2).toHaveBeenCalledTimes(1);
    expect(endStage1).not.toHaveBeenCalled();
  });

  it('picking an outcome shows the inline banner with the patient and outcome; picking another replaces it; Cancel writes nothing', () => {
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
    fireEvent.press(s1('referToIcu'));
    expect(screen.getByText('End visit for Shravani with outcome “Refer to high dependency unit/ICU”?')).toBeTruthy();
    expect(screen.getByText('Saved observations will be retained.')).toBeTruthy();
    expect(s1('moveToStage2').props.accessibilityState.selected).toBe(false);
    expect(screen.getByRole('button', { name: 'Confirm & End Visit' })).toBeTruthy();

    fireEvent.press(s1('shiftToCSection'));
    expect(screen.getByText('End visit for Shravani with outcome “Shift to C-Section”?')).toBeTruthy();
    expect(s1('referToIcu').props.accessibilityState.selected).toBe(false);

    fireEvent.press(s1('moveToStage2'));
    expect(screen.queryByTestId('end-stage1-banner')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Complete Stage 1?')).toBeNull();
    expect(startStage2).not.toHaveBeenCalled();
    expect(endStage1).not.toHaveBeenCalled();
  });

  it.each([['referToIcu'], ['selfDischarge'], ['shiftToCSection']])(
    'Confirm & End Visit on %s completes the visit and goes back to Home, with the same stored outcome and no second question',
    async (id) => {
      endStage1.mockResolvedValue(COMPLETED);
      render(<TimelineScreen {...props} />);

      fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
      fireEvent.press(s1(id));
      fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));

      await waitFor(() => expect(popTo).toHaveBeenCalledWith('Home'));
      expect(endStage1).toHaveBeenCalledTimes(1);
      expect(endStage1).toHaveBeenCalledWith(id, { otherComment: undefined });
    },
  );

  it('Refer to other Hospital: Confirm & End Visit takes the Refer Section details, then writes', async () => {
    endStage1.mockResolvedValue(COMPLETED);
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
    fireEvent.press(s1('referOtherHospital'));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));
    expect(await screen.findByText('Refer Section')).toBeTruthy();
    expect(endStage1).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText('Hospital Name'), 'district hospital');
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' })); // PD-4: Cancel / Confirm
    await waitFor(() => expect(endStage1).toHaveBeenCalledWith('referOtherHospital', {
      hospitalName: 'District hospital',
      doctorName: '',
      note: '',
    }));
  });

  it('Maternal Mortality: its banner, then the reason is still required before anything is written', async () => {
    endStage1.mockResolvedValue(COMPLETED);
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
    fireEvent.press(s1('motherDeath'));
    expect(screen.getByText('End visit for Shravani with outcome “Maternal Mortality”?')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));
    await screen.findByPlaceholderText('Enter Reason');

    fireEvent.press(screen.getByRole('button', { name: 'Confirm' })); // PD-4: Cancel / Confirm
    expect(await screen.findByText('Please enter reason')).toBeTruthy();
    expect(endStage1).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Reason'), '   '); // PD-1: blank is no reason
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    await new Promise((r) => setTimeout(r, 20));
    expect(endStage1).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Reason'), 'PPH');
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(endStage1).toHaveBeenCalledWith('motherDeath', { reason: 'PPH' }));
  });

  it('End Second Stage: the Figma dialog opens with nothing picked (Android); the comment box is the "Other" choice, ended through the banner', async () => {
    endStage2.mockResolvedValue(COMPLETED);
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    expect(screen.getByText('Complete Stage 2')).toBeTruthy();
    expect(screen.getByText('Continue this visit in Stage 3 - Delivery Details')).toBeTruthy();
    S2_IDS.forEach((id) => expect(s2(id).props.accessibilityState.selected).toBe(false));
    expect(screen.queryByTestId('end-stage2-banner')).toBeNull();

    // 2026-12-14: Confirm with nothing picked says Android's "Please select an option" and hands nothing on.
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Please select an option')).toBeTruthy();
    expect(endStage2).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();

    fireEvent.press(s2('stage3EarlyPostpartum'));
    expect(s2('stage3EarlyPostpartum').props.accessibilityState.selected).toBe(true);
    fireEvent.changeText(screen.getByPlaceholderText('Enter Other Comment'), 'family took her home');
    expect(s2('stage3EarlyPostpartum').props.accessibilityState.selected).toBe(false);
    expect(screen.getByText('End visit for Shravani with outcome “Family took her home”?')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));

    await waitFor(() => expect(endStage2).toHaveBeenCalledWith('other', { otherComment: 'Family took her home' }));
    expect(popTo).toHaveBeenCalledWith('Home');
  });

  it('End Second Stage: it is one choice, a card empties the comment, and a blank "Other" keeps the dialog open', async () => {
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('motherDeath'));
    expect(s2('motherDeath').props.accessibilityState.selected).toBe(true);
    expect(s2('stage3EarlyPostpartum').props.accessibilityState.selected).toBe(false);
    expect(screen.getByText('End visit for Shravani with outcome “Maternal Mortality”?')).toBeTruthy();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Other Comment'), 'x');
    expect(s2('motherDeath').props.accessibilityState.selected).toBe(false);
    fireEvent.press(s2('referToIcu'));
    expect(screen.getByPlaceholderText('Enter Other Comment').props.value).toBe('');

    fireEvent(screen.getByPlaceholderText('Enter Other Comment'), 'focus');
    expect(screen.queryByTestId('end-stage2-banner')).toBeNull();
    // A blank "Other" is no choice yet, so the button is the neutral Confirm (2026-12-14).
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Please select an option')).toBeTruthy();
    expect(endStage2).not.toHaveBeenCalled();

    // only spaces is no comment either (PD-2, 2026-12-12)
    fireEvent.changeText(screen.getByPlaceholderText('Enter Other Comment'), '   ');
    expect(screen.queryByTestId('end-stage2-banner')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText('Please select an option')).toBeTruthy();
    expect(endStage2).not.toHaveBeenCalled();
  });

  it('L-1 (2026-12-11): a quick double tap on Yes opens ONE delivery form', async () => {
    endStage2.mockResolvedValue({ kind: 'openDeliveryForm' });
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('stage3EarlyPostpartum'));
    const yes = screen.getByRole('button', { name: 'Yes' });
    fireEvent.press(yes);
    fireEvent.press(yes);
    fireEvent.press(yes);

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('DeliveryDetails', { visitUuid: 'visit-1' }));
    await new Promise((r) => setTimeout(r, 50));
    expect(endStage2).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('L-1: a double tap on the Maternal Mortality Confirm writes once', async () => {
    endStage1.mockResolvedValue(COMPLETED);
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
    fireEvent.press(s1('motherDeath'));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));
    fireEvent.changeText(await screen.findByPlaceholderText('Enter Reason'), 'PPH');
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    fireEvent.press(confirm);
    fireEvent.press(confirm);

    await waitFor(() => expect(endStage1).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(endStage1).toHaveBeenCalledTimes(1);
  });

  describe('L-6 (2026-12-11): a write that saved nothing says "Not saved" instead of closing silently', () => {
    const notSaved = 'timeline-end-stage-failed-dialog';

    it('End Stage 1 ending that returns null: the dialog, no navigation; Okay closes it', async () => {
      endStage1.mockResolvedValue(null);
      render(<TimelineScreen {...props} />);

      fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
      fireEvent.press(s1('selfDischarge'));
      fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));

      expect(await screen.findByTestId(notSaved)).toBeTruthy();
      expect(screen.getByText('The stage could not be ended. Please try again.')).toBeTruthy();
      expect(popTo).not.toHaveBeenCalled();
      fireEvent.press(screen.getByTestId(`${notSaved}-confirm`));
      expect(screen.queryByTestId(notSaved)).toBeNull();
    });

    it('Move to Stage 2 that writes nothing (false): the dialog', async () => {
      startStage2.mockResolvedValue(false);
      render(<TimelineScreen {...props} />);

      fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
      fireEvent.press(s1('moveToStage2'));
      fireEvent.press(screen.getByRole('button', { name: 'Move to Stage 2' }));
      fireEvent.press(await screen.findByRole('button', { name: 'Yes' }));

      expect(await screen.findByTestId(notSaved)).toBeTruthy();
    });

    it('Move to Stage 2 that succeeds: no dialog', async () => {
      startStage2.mockResolvedValue(true);
      render(<TimelineScreen {...props} />);

      fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
      fireEvent.press(s1('moveToStage2'));
      fireEvent.press(screen.getByRole('button', { name: 'Move to Stage 2' }));
      fireEvent.press(await screen.findByRole('button', { name: 'Yes' }));

      await waitFor(() => expect(startStage2).toHaveBeenCalledTimes(1));
      expect(screen.queryByTestId(notSaved)).toBeNull();
    });

    it('End Stage 2 ending and Stage 3 that return null: the dialog', async () => {
      endStage2.mockResolvedValue(null);
      stage2VM();
      render(<TimelineScreen {...props} />);

      fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
      fireEvent.press(s2('stage3EarlyPostpartum'));
      fireEvent.press(screen.getByRole('button', { name: 'Yes' }));
      expect(await screen.findByTestId(notSaved)).toBeTruthy();
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  it.each([['referToIcu'], ['selfDischarge'], ['shiftToCSection']])(
    'End Second Stage: Confirm & End Visit on %s writes the same outcome with no second question',
    async (id) => {
      endStage2.mockResolvedValue(COMPLETED);
      stage2VM();
      render(<TimelineScreen {...props} />);

      fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
      fireEvent.press(s2(id));
      expect(screen.getByTestId('end-stage2-banner')).toBeTruthy();
      fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));

      await waitFor(() => expect(endStage2).toHaveBeenCalledTimes(1));
      expect(endStage2).toHaveBeenCalledWith(id, { otherComment: '' });
      expect(popTo).toHaveBeenCalledWith('Home');
    },
  );

  it('End Second Stage: Refer to other Hospital takes the Refer Section details, then writes', async () => {
    endStage2.mockResolvedValue(COMPLETED);
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('referOtherHospital'));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));
    expect(await screen.findByText('Refer Section')).toBeTruthy();
    expect(endStage2).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByLabelText('Hospital Name'), 'district hospital');
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' })); // PD-4: Cancel / Confirm
    await waitFor(() => expect(endStage2).toHaveBeenCalledWith('referOtherHospital', {
      hospitalName: 'District hospital',
      doctorName: '',
      note: '',
    }));
  });

  it('End Second Stage: Maternal Mortality still needs a reason before anything is written', async () => {
    endStage2.mockResolvedValue(COMPLETED);
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('motherDeath'));
    fireEvent.press(screen.getByRole('button', { name: 'Confirm & End Visit' }));
    fireEvent.changeText(await screen.findByPlaceholderText('Enter Reason'), 'PPH');
    fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(endStage2).toHaveBeenCalledWith('motherDeath', { reason: 'PPH' }));
  });

  it('End Second Stage: Move to Stage 3 - Delivery Details opens the delivery form for this visit, with no second confirmation (Android)', async () => {
    endStage2.mockResolvedValue({ kind: 'openDeliveryForm' });
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('stage3EarlyPostpartum'));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith('DeliveryDetails', { visitUuid: 'visit-1' }));
    // Re-read and gated by the view model; the form itself writes the delivery on Save, so nothing here completes the visit.
    expect(endStage2).toHaveBeenCalledWith('stage3EarlyPostpartum', {});
    expect(popTo).not.toHaveBeenCalled();
    expect(screen.queryByText('Complete Stage 2')).toBeNull();
  });

  it('End Second Stage: the form does not open when the visit read refuses it (stale screen, not the holder, already saved)', async () => {
    endStage2.mockResolvedValue(null);
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('stage3EarlyPostpartum'));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    await waitFor(() => expect(endStage2).toHaveBeenCalled());
    expect(navigate).not.toHaveBeenCalled();
  });

  it('End Second Stage: only an openDeliveryForm answer opens the form (any other answer does not)', async () => {
    endStage2.mockResolvedValue({ kind: 'alreadyCompleted' });
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(s2('stage3EarlyPostpartum'));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    await waitFor(() => expect(endStage2).toHaveBeenCalled());
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([
    ['End First Stage', 'motherDeath', 'end-stage1-option-'],
    ['End Second Stage', 'stage3EarlyPostpartum', 'end-stage2-option-'],
  ])('%s: after a pick and Cancel, the reopened dialog has nothing picked again (Android, 2026-12-14)', (button, picked, prefix) => {
    if (button === 'End Second Stage') stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: button }));
    fireEvent.press(screen.getByTestId(`${prefix}${picked}`));
    expect(screen.getByTestId(`${prefix}${picked}`).props.accessibilityState.selected).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    fireEvent.press(screen.getByRole('button', { name: button }));
    (button === 'End Second Stage' ? S2_IDS : S1_IDS).forEach((id) =>
      expect(screen.getByTestId(`${prefix}${id}`).props.accessibilityState.selected).toBe(false),
    );
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy();
    expect(endStage1).not.toHaveBeenCalled();
    expect(endStage2).not.toHaveBeenCalled();
    expect(startStage2).not.toHaveBeenCalled();
  });

  it('End Second Stage: Cancel on the choice dialog opens nothing and leaves the stage as it was', () => {
    stage2VM();
    render(<TimelineScreen {...props} />);

    fireEvent.press(screen.getByRole('button', { name: 'End Second Stage' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(endStage2).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.queryByText('Complete Stage 2')).toBeNull();
  });

  it('End Stage is disabled for a nurse who does not hold the visit, and does nothing without a stage to end', () => {
    (useTimelineViewModel as jest.Mock).mockReturnValue({ ...viewModel, isVisitHolder: false });
    const { rerender } = render(<TimelineScreen {...props} />);
    expect(screen.getByRole('button', { name: 'End First Stage' }).props.accessibilityState.disabled).toBe(true);

    (useTimelineViewModel as jest.Mock).mockReturnValue({ ...viewModel, endStage: null });
    rerender(<TimelineScreen {...props} />);
    fireEvent.press(screen.getByRole('button', { name: 'End First Stage' }));
    expect(screen.queryByText('Select an option')).toBeNull();
  });

  it('a completed visit shows its outcome instead of End Stage and the quick actions (Android)', () => {
    (useTimelineViewModel as jest.Mock).mockReturnValue({
      ...viewModel,
      visitComplete: true,
      outcome: { outcome: 'Refer to high dependency unit / ICU', hasMotherDeceased: false, motherDeceasedReason: null, otherComment: null },
    });
    render(<TimelineScreen {...props} />);

    expect(screen.getByText('Mother Outcome: Refer to high dependency unit / ICU')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'End First Stage' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send SOS alert' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'View more' })).toBeNull();
  });

  it('a Maternal Mortality outcome (stored as "Mother Death") shows its reason, and View more the full text', () => {
    (useTimelineViewModel as jest.Mock).mockReturnValue({
      ...viewModel,
      visitComplete: true,
      outcome: { outcome: 'Mother Death', hasMotherDeceased: true, motherDeceasedReason: 'PPH', otherComment: null },
    });
    render(<TimelineScreen {...props} />);

    expect(screen.getByText('Outcome: Maternal Mortality')).toBeTruthy();
    expect(screen.getByText('Reason: PPH')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'View more' }));
    expect(screen.getByText('Maternal Mortality Reason:\nPPH')).toBeTruthy();
  });

  describe('after the delivery is saved (2026-12-29)', () => {
    const DELIVERED = {
      ...viewModel,
      activeStage: 'earlyPostpartum' as const,
      endStage: null,
      sosAvailable: false,
      delivery: {
        modeText: 'Normal Vaginal Delivery',
        deliveredOn: '29/12/2026',
        deliveredAt: '22:05',
        birthKind: 'Live Birth',
        stillbirthKind: null,
        babySex: 'Female',
        birthWeightGrams: '3100',
      },
    };
    const editLink = () => screen.queryByTestId(LABOUR_TEST_IDS.timeline.deliveryEdit);

    it('Edit opens the delivery form on the saved delivery, once per visit to the form', () => {
      (useTimelineViewModel as jest.Mock).mockReturnValue(DELIVERED);
      render(<TimelineScreen {...props} />);
      fireEvent.press(editLink()!);
      fireEvent.press(editLink()!);
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith('DeliveryDetails', { visitUuid: 'visit-1', mode: 'edit' });
      focusListeners.forEach((listener) => listener()); // back on the Timeline
      fireEvent.press(editLink()!);
      expect(navigate).toHaveBeenCalledTimes(2);
    });

    it('has no Edit for a nurse who does not hold the visit', () => {
      (useTimelineViewModel as jest.Mock).mockReturnValue({ ...DELIVERED, isVisitHolder: false });
      render(<TimelineScreen {...props} />);
      expect(screen.getByTestId(LABOUR_TEST_IDS.timeline.deliveryRecorded)).toBeTruthy();
      expect(editLink()).toBeNull();
    });
  });
});
