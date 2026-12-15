import '@/core/i18n';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { OUTCOME_TEXT_MAX_LENGTH, STAGE1_OUTCOME, STAGE2_OUTCOME } from '@ezazi/clinical-rules';

import { EndStage1ChoiceDialog, EndStage2Dialog, MotherDeathDialog, ReferHospitalDialog } from '../EndStageDialogs';
import { LABOUR_TEST_IDS } from '../../testIds';

const IDS = LABOUR_TEST_IDS.endStage;
const confirm = (id: string) => fireEvent.press(screen.getByTestId(`${id}-confirm`));
const cancel = (id: string) => fireEvent.press(screen.getByTestId(`${id}-cancel`));
const isSelected = (id: string) => Boolean(screen.getByTestId(id).props.accessibilityState?.selected);
/** Every choice of a dialog that is drawn picked. */
const pickedStage1 = () => Object.values(STAGE1_OUTCOME).filter((id) => isSelected(IDS.stage1Option(id)));
const pickedStage2 = () =>
  Object.values(STAGE2_OUTCOME).filter((id) => id !== STAGE2_OUTCOME.OTHER && isSelected(IDS.stage2Option(id)));
/** Types into a box the way the device reports it: the whole new text after one edit. */
const type = (id: string, text: string) => fireEvent.changeText(screen.getByTestId(id), text);

/** QA 2026-12-11: dialog validations against Android (ReferTypeHelper, VisitCompletionHelper, CompleteVisitOnEnd2StageDialog). */
describe('End Stage dialogs: validation and cancel', () => {
  describe('Refer Section (all three fields optional, no length cap, no trim; Android FirstLetterUpperCaseInputFilter)', () => {
    it('Yes with everything empty hands on three empty strings (Android then writes REFER_TYPE only)', async () => {
      const onDone = jest.fn();
      render(<ReferHospitalDialog visible onCancel={jest.fn()} onDone={onDone} />);
      confirm(IDS.referDialog);
      await waitFor(() => expect(onDone).toHaveBeenCalledWith({ hospitalName: '', doctorName: '', note: '' }));
    });

    it('keeps only ASCII letters, digits and punctuation, upper-cases the first letter, never trims', async () => {
      const onDone = jest.fn();
      render(<ReferHospitalDialog visible onCancel={jest.fn()} onDone={onDone} />);
      fireEvent.changeText(screen.getByTestId(IDS.referHospital), 'ménage hospital, 5th');
      fireEvent.changeText(screen.getByTestId(IDS.referDoctor), '  dr rao ');
      fireEvent.changeText(screen.getByTestId(IDS.referNote), 'line1\nline2 हि');
      confirm(IDS.referDialog);
      await waitFor(() =>
        expect(onDone).toHaveBeenCalledWith({ hospitalName: 'Mnage hospital, 5th', doctorName: '  dr rao ', note: 'Line1line2 ' }),
      );
    });

    // 2026-12-14: Android's FirstLetterUpperCaseInputFilter upper-cases only text typed at the very start (dstart == 0),
    // so deleting the first letter leaves the next one as typed (FirstLetterUpperCaseInputFilter.kt 17-29).
    it.each([
      ['Hospital Name', IDS.referHospital],
      ['Doctor Name', IDS.referDoctor],
      ['Note', IDS.referNote],
    ])('%s: types "dr" as "Dr", and deleting the "D" leaves "r" lower case (Android edit filter)', (_name, id) => {
      render(<ReferHospitalDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
      type(id, 'd');
      expect(screen.getByTestId(id).props.value).toBe('D');
      type(id, 'Dr');
      expect(screen.getByTestId(id).props.value).toBe('Dr');
      type(id, 'r');
      expect(screen.getByTestId(id).props.value).toBe('r');
    });

    it('No (cancel) hands nothing on and clears what was typed', async () => {
      const onDone = jest.fn();
      const onCancel = jest.fn();
      render(<ReferHospitalDialog visible onCancel={onCancel} onDone={onDone} />);
      fireEvent.changeText(screen.getByTestId(IDS.referHospital), 'abc');
      cancel(IDS.referDialog);
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onDone).not.toHaveBeenCalled();
      expect(screen.getByTestId(IDS.referHospital).props.value).toBe('');
    });
  });

  describe('Mother Death reason (Android: required, length() > 0, max 300, no trim; PD-1: blank rejected)', () => {
    it('empty: "Please enter reason", nothing handed on', async () => {
      const onDone = jest.fn();
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
      confirm(IDS.motherDeathDialog);
      expect(await screen.findByText('Please enter reason')).toBeTruthy();
      expect(onDone).not.toHaveBeenCalled();
    });

    it.each([['   '], ['\t'], [' \n ']])('whitespace-only %j: "Please enter reason", nothing handed on (PD-1, 2026-12-11)', async (text) => {
      const onDone = jest.fn();
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), text);
      confirm(IDS.motherDeathDialog);
      expect(await screen.findByText('Please enter reason')).toBeTruthy();
      expect(onDone).not.toHaveBeenCalled();
    });

    it('a reason with text is handed on as typed, not trimmed (Android stored form)', async () => {
      const onDone = jest.fn();
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), ' pph ');
      confirm(IDS.motherDeathDialog);
      await waitFor(() => expect(onDone).toHaveBeenCalledWith(' pph '));
    });

    it('caps the box at 300 characters and shows the counter', () => {
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
      expect(screen.getByTestId(IDS.motherDeathReason).props.maxLength).toBe(300);
      expect(OUTCOME_TEXT_MAX_LENGTH).toBe(300);
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), 'pph');
      expect(screen.getByText('3/300')).toBeTruthy();
    });

    it('rejects a reason over 300 characters even if the box cap is bypassed (paste)', async () => {
      const onDone = jest.fn();
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), 'A'.repeat(301));
      confirm(IDS.motherDeathDialog);
      await new Promise((r) => setTimeout(r, 50));
      expect(onDone).not.toHaveBeenCalled();
    });

    it('the edit filter: "dr" becomes "Dr", and deleting the "D" leaves "r" lower case (Android, 2026-12-14)', () => {
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
      type(IDS.motherDeathReason, 'd');
      type(IDS.motherDeathReason, 'Dr');
      expect(screen.getByTestId(IDS.motherDeathReason).props.value).toBe('Dr');
      type(IDS.motherDeathReason, 'r');
      expect(screen.getByTestId(IDS.motherDeathReason).props.value).toBe('r');
      expect(screen.getByText('1/300')).toBeTruthy();
    });

    it('No clears the typed reason', () => {
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={jest.fn()} />);
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), 'abc');
      cancel(IDS.motherDeathDialog);
      expect(screen.getByTestId(IDS.motherDeathReason).props.value).toBe('');
    });
  });

  describe('End Stage 2 choice', () => {
    it('opens with nothing picked and the neutral "Confirm", as Android (2026-12-14)', () => {
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      expect(pickedStage2()).toEqual([]);
      expect(screen.getByTestId(IDS.stage2OtherComment).props.value).toBe('');
      expect(screen.getByText('Confirm')).toBeTruthy();
      expect(screen.queryByTestId(IDS.stage2Banner)).toBeNull();
    });

    it('Confirm with nothing picked: "Please select an option" (CompleteVisitOnEnd2StageDialog 133), nothing handed on, the sheet stays', async () => {
      const onChoose = jest.fn();
      const onCancel = jest.fn();
      render(<EndStage2Dialog visible onCancel={onCancel} onChoose={onChoose} />);
      confirm(IDS.stage2Dialog);
      expect(await screen.findByText('Please select an option')).toBeTruthy();
      await new Promise((r) => setTimeout(r, 50));
      expect(onChoose).not.toHaveBeenCalled();
      expect(onCancel).not.toHaveBeenCalled();
      expect(screen.getByTestId(IDS.stage2Dialog)).toBeTruthy();
    });

    it('a refused Confirm does not use up the once-guard; picking clears the message, then Yes hands Stage 3 on', async () => {
      const onChoose = jest.fn();
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      confirm(IDS.stage2Dialog);
      await screen.findByText('Please select an option');
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
      expect(screen.queryByText('Please select an option')).toBeNull();
      expect(screen.getByText('Yes')).toBeTruthy();
      confirm(IDS.stage2Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalledWith(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM, ''));
    });

    it.each([['   '], ['\t'], ['']])('"Other" with comment %j: "Please select an option", nothing handed on (PD-2, as Android)', async (text) => {
      const onChoose = jest.fn();
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.changeText(screen.getByTestId(IDS.stage2OtherComment), text);
      fireEvent(screen.getByTestId(IDS.stage2OtherComment), 'focus');
      confirm(IDS.stage2Dialog);
      expect(await screen.findByText('Please select an option')).toBeTruthy();
      expect(onChoose).not.toHaveBeenCalled();
    });

    it('the error clears as soon as the comment is typed, and "Other" goes on with the comment untrimmed', async () => {
      const onChoose = jest.fn();
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent(screen.getByTestId(IDS.stage2OtherComment), 'focus');
      confirm(IDS.stage2Dialog);
      await screen.findByText('Please select an option');
      fireEvent.changeText(screen.getByTestId(IDS.stage2OtherComment), ' went home');
      expect(screen.queryByText('Please select an option')).toBeNull();
      confirm(IDS.stage2Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalledWith(STAGE2_OUTCOME.OTHER, ' went home'));
    });

    it('the comment box is capped at 300 and filtered like Android', () => {
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      expect(screen.getByTestId(IDS.stage2OtherComment).props.maxLength).toBe(300);
      fireEvent.changeText(screen.getByTestId(IDS.stage2OtherComment), 'née');
      expect(screen.getByTestId(IDS.stage2OtherComment).props.value).toBe('Ne');
    });

    it('the comment\'s edit filter: "dr" becomes "Dr", and deleting the "D" leaves "r" lower case (Android, 2026-12-14)', () => {
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      type(IDS.stage2OtherComment, 'd');
      type(IDS.stage2OtherComment, 'Dr');
      expect(screen.getByTestId(IDS.stage2OtherComment).props.value).toBe('Dr');
      type(IDS.stage2OtherComment, 'r');
      expect(screen.getByTestId(IDS.stage2OtherComment).props.value).toBe('r');
    });

    it('Cancel hands nothing on and the next opening starts with nothing picked again', () => {
      const onChoose = jest.fn();
      const onCancel = jest.fn();
      const view = render(<EndStage2Dialog visible onCancel={onCancel} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.MOTHER_DEATH)));
      cancel(IDS.stage2Dialog);
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onChoose).not.toHaveBeenCalled();
      view.rerender(<EndStage2Dialog visible={false} onCancel={onCancel} onChoose={onChoose} />);
      view.rerender(<EndStage2Dialog visible onCancel={onCancel} onChoose={onChoose} />);
      expect(pickedStage2()).toEqual([]);
      expect(screen.getByText('Confirm')).toBeTruthy();
    });

    it('closed from outside with a pick (no Cancel), the next opening starts empty, message and comment gone', async () => {
      const view = render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      confirm(IDS.stage2Dialog);
      await screen.findByText('Please select an option');
      fireEvent.changeText(screen.getByTestId(IDS.stage2OtherComment), 'abc');
      view.rerender(<EndStage2Dialog visible={false} onCancel={jest.fn()} onChoose={jest.fn()} />);
      view.rerender(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      await waitFor(() => expect(screen.getByTestId(IDS.stage2OtherComment).props.value).toBe(''));
      expect(pickedStage2()).toEqual([]);
      expect(screen.queryByText('Please select an option')).toBeNull();
    });

    it('Stage 3 and Mother Death can never both be picked (single choice; ADR-0008)', () => {
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.MOTHER_DEATH)));
      const selected = Object.values(STAGE2_OUTCOME).filter(
        (id) => id !== STAGE2_OUTCOME.OTHER && screen.getByTestId(IDS.stage2Option(id)).props.accessibilityState.selected,
      );
      expect(selected).toEqual([STAGE2_OUTCOME.MOTHER_DEATH]);
    });

    it('FIXED 2026-12-11 DOUBLE-TAP-STAGE2: a quick double tap on Yes hands on ONE choice (the async handleSubmit runs twice; Stage 3 would navigate twice)', async () => {
      const onChoose = jest.fn();
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.SELF_DISCHARGE)));
      confirm(IDS.stage2Dialog);
      confirm(IDS.stage2Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 50));
      expect(onChoose).toHaveBeenCalledTimes(1);
    });

    it('double tap on Yes with Move to Stage 3 picked hands Stage 3 on once (one delivery form)', async () => {
      const onChoose = jest.fn();
      render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
      confirm(IDS.stage2Dialog);
      confirm(IDS.stage2Dialog);
      confirm(IDS.stage2Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 50));
      expect(onChoose).toHaveBeenCalledTimes(1);
      expect(onChoose).toHaveBeenCalledWith(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM, '');
    });

    it('the once-guard is armed again when the dialog opens again', async () => {
      const onChoose = jest.fn();
      const view = render(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
      confirm(IDS.stage2Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalledTimes(1));
      view.rerender(<EndStage2Dialog visible={false} onCancel={jest.fn()} onChoose={onChoose} />);
      view.rerender(<EndStage2Dialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)));
      confirm(IDS.stage2Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalledTimes(2));
    });
  });

  describe('double tap on the details dialogs hands on once (L-1, 2026-12-11)', () => {
    it('Refer Section Confirm', async () => {
      const onDone = jest.fn();
      render(<ReferHospitalDialog visible onCancel={jest.fn()} onDone={onDone} />);
      confirm(IDS.referDialog);
      confirm(IDS.referDialog);
      await waitFor(() => expect(onDone).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 50));
      expect(onDone).toHaveBeenCalledTimes(1);
    });

    it('Maternal Mortality Confirm', async () => {
      const onDone = jest.fn();
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), 'PPH');
      confirm(IDS.motherDeathDialog);
      confirm(IDS.motherDeathDialog);
      await waitFor(() => expect(onDone).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 50));
      expect(onDone).toHaveBeenCalledTimes(1);
    });

    it('End Stage 1: a second tap after the hand-on hands nothing more on (the reset dialog has nothing picked)', async () => {
      const onChoose = jest.fn();
      render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.SELF_DISCHARGE)));
      confirm(IDS.stage1Dialog);
      confirm(IDS.stage1Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 50));
      expect(onChoose).toHaveBeenCalledTimes(1);
      expect(onChoose).toHaveBeenCalledWith(STAGE1_OUTCOME.SELF_DISCHARGE);
    });

    it('a rejected Confirm (blank reason) does not use up the guard', async () => {
      const onDone = jest.fn();
      render(<MotherDeathDialog visible onCancel={jest.fn()} onDone={onDone} />);
      confirm(IDS.motherDeathDialog);
      await screen.findByText('Please enter reason');
      fireEvent.changeText(screen.getByTestId(IDS.motherDeathReason), 'PPH');
      confirm(IDS.motherDeathDialog);
      await waitFor(() => expect(onDone).toHaveBeenCalledWith('PPH'));
    });
  });

  describe('End Stage 1 choice', () => {
    it('opens with nothing picked, the neutral "Confirm" and no banner, as Android (2026-12-14)', () => {
      render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      expect(pickedStage1()).toEqual([]);
      expect(screen.getByText('Confirm')).toBeTruthy();
      expect(screen.queryByTestId(IDS.stage1Banner)).toBeNull();
    });

    it('Confirm with nothing picked: "Please select item" (SingleChoiceDialogFragment 46), nothing handed on, the sheet stays', async () => {
      const onChoose = jest.fn();
      const onCancel = jest.fn();
      render(<EndStage1ChoiceDialog visible onCancel={onCancel} onChoose={onChoose} />);
      confirm(IDS.stage1Dialog);
      expect((await screen.findByText('Please select item')).props.accessibilityLiveRegion).toBe('polite');
      expect(onChoose).not.toHaveBeenCalled();
      expect(onCancel).not.toHaveBeenCalled();
      expect(screen.getByTestId(IDS.stage1Dialog)).toBeTruthy();
    });

    it('a refused Confirm does not use up the once-guard; picking clears the message, then the button hands the pick on', async () => {
      const onChoose = jest.fn();
      render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      confirm(IDS.stage1Dialog);
      await screen.findByText('Please select item');
      confirm(IDS.stage1Dialog);
      await screen.findByText('Please select item');
      expect(onChoose).not.toHaveBeenCalled();
      fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)));
      expect(screen.queryByText('Please select item')).toBeNull();
      expect(screen.getAllByText('Move to Stage 2').length).toBeGreaterThan(1); // the card and the button
      confirm(IDS.stage1Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalledTimes(1));
      expect(onChoose).toHaveBeenCalledWith(STAGE1_OUTCOME.MOVE_TO_STAGE2);
    });

    it('every ending is a single choice that the button hands on once, then the dialog is empty again', async () => {
      const onChoose = jest.fn();
      render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.SELF_DISCHARGE)));
      fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.REFER_TO_ICU)));
      expect(pickedStage1()).toEqual([STAGE1_OUTCOME.REFER_TO_ICU]);
      confirm(IDS.stage1Dialog);
      await waitFor(() => expect(onChoose).toHaveBeenCalledTimes(1));
      expect(onChoose).toHaveBeenCalledWith(STAGE1_OUTCOME.REFER_TO_ICU);
      expect(pickedStage1()).toEqual([]);
    });

    it('Cancel hands nothing on; the next opening is unpicked again', () => {
      const onChoose = jest.fn();
      const view = render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.MOTHER_DEATH)));
      cancel(IDS.stage1Dialog);
      expect(onChoose).not.toHaveBeenCalled();
      view.rerender(<EndStage1ChoiceDialog visible={false} onCancel={jest.fn()} onChoose={onChoose} />);
      view.rerender(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={onChoose} />);
      expect(pickedStage1()).toEqual([]);
      expect(screen.getByText('Confirm')).toBeTruthy();
    });

    it('closed with the ✕ or from outside after a pick and a refused Confirm, the next opening starts empty', async () => {
      const view = render(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      confirm(IDS.stage1Dialog);
      await screen.findByText('Please select item');
      fireEvent.press(screen.getByTestId(IDS.stage1Option(STAGE1_OUTCOME.SHIFT_TO_C_SECTION)));
      fireEvent.press(screen.getByTestId(`${IDS.stage1Dialog}-close`));
      view.rerender(<EndStage1ChoiceDialog visible={false} onCancel={jest.fn()} onChoose={jest.fn()} />);
      view.rerender(<EndStage1ChoiceDialog visible onCancel={jest.fn()} onChoose={jest.fn()} />);
      expect(pickedStage1()).toEqual([]);
      expect(screen.queryByText('Please select item')).toBeNull();
    });
  });
});
