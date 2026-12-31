import '@/core/i18n';
import { Text } from 'react-native';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { usePreventRemove } from '@react-navigation/native';
import { discardCapturedPhoto } from '@/core/services/photo';
import { useRegistrationDraftStore } from '../../stores/registrationDraft.store';
import { RegistrationStepLayout } from '../RegistrationStepLayout';
import type { RegistrationStep } from '../RegistrationStepper';

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

// The layout owns the discard path, so it reaches for navigation and for the
// hardware-back guard. `usePreventRemove` is stubbed rather than spread from
// the real module: it registers against a route that does not exist here.
// Because it is stubbed, the only thing a test can see is the CONDITION the
// layout arms it with — which is the part that was wrong, so that is asserted
// directly below.
const mockPopTo = jest.fn();
let mockIsFocused = true;

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), popTo: mockPopTo }),
  useIsFocused: () => mockIsFocused,
  usePreventRemove: jest.fn(),
}));

// Pressing Yes runs the real store's discard, which calls the photo service.
// Mocked so no test reaches the disk.
jest.mock('@/core/services/photo', () => ({
  discardCapturedPhoto: jest.fn().mockResolvedValue(undefined),
  deletePatientPhoto: jest.fn().mockResolvedValue(undefined),
  commitPhoto: jest.fn(),
  isCapturedPhoto: jest.fn(),
}));

const guard = usePreventRemove as jest.MockedFunction<typeof usePreventRemove>;
const armedWith = () => guard.mock.calls.at(-1)?.[0];

beforeEach(() => {
  jest.clearAllMocks();
  mockIsFocused = true;
  // The layout reads the mode at mount, and some tests put the store in edit.
  // Zustand state is module-global, so without this one test's edit leaks into
  // the next and a create test fails on test order.
  //
  // Every test starts WITH a draft: the guard stands down when the store is
  // empty (except while a discard runs), so the tests need a uuid to see it armed.
  useRegistrationDraftStore.setState({
    mode: 'create',
    editOrigin: null,
    patientUuid: PATIENT_UUID,
    isSaving: false,
  });
});

function renderLayout(currentStep: RegistrationStep = 'personal') {
  return render(
    <RegistrationStepLayout
      currentStep={currentStep}
      title="Personal Details"
      subtitle="Basic details"
      footer={<Text>Continue</Text>}
    >
      <Text>the form fields</Text>
    </RegistrationStepLayout>,
  );
}

describe('RegistrationStepLayout', () => {
  it('renders the title, the subtitle, the fields and the footer', () => {
    renderLayout();

    expect(screen.getByText('Personal Details')).toBeTruthy();
    expect(screen.getByText('Basic details')).toBeTruthy();
    expect(screen.getByText('the form fields')).toBeTruthy();
    expect(screen.getByText('Continue')).toBeTruthy();
  });

  it('counts the step the screen says it is on', () => {
    renderLayout('personal');
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
  });

  it('counts the address step as the second of two', () => {
    renderLayout('address');
    expect(screen.getByText('Step 2 of 2')).toBeTruthy();
  });

  // The X and the dialog both live here, so step 2 abandons the same way step
  // 1 does and neither screen renders either of them.
  it('raises the discard dialog from the X', () => {
    renderLayout();

    expect(screen.queryByText('Close patient registration?')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));

    expect(screen.getByText('Close patient registration?')).toBeTruthy();
  });

  it('puts the dialog away again on No', () => {
    renderLayout();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    fireEvent.press(screen.getByRole('button', { name: 'No' }));

    expect(screen.queryByText('Close patient registration?')).toBeNull();
  });

  it('puts the dialog away as soon as Yes is pressed', () => {
    // Hold the discard open, so it cannot finish after the test ends.
    (discardCapturedPhoto as jest.Mock).mockReturnValueOnce(new Promise<void>(() => {}));
    renderLayout();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    expect(screen.queryByText('Close patient registration?')).toBeNull();
  });

  it('pops to Home when Yes is pressed in create', async () => {
    renderLayout();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    // The discard is async; the pop waits for it.
    await waitFor(() => expect(mockPopTo).toHaveBeenCalledWith('Home'));
  });

  it('pops to where the edit started, with its uuid, when Yes is pressed in an edit', async () => {
    useRegistrationDraftStore.setState({
      mode: 'edit',
      editOrigin: 'PatientRegistered',
      patientUuid: PATIENT_UUID,
    });
    renderLayout();

    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

    await waitFor(() =>
      expect(mockPopTo).toHaveBeenCalledWith('PatientRegistered', { patientUuid: PATIENT_UUID }),
    );
  });

  describe('during an edit', () => {
    beforeEach(() => {
      useRegistrationDraftStore.setState({ mode: 'edit', editOrigin: 'PatientRegistered' });
    });

    it('hides the step counter and the stepper, and keeps Close', () => {
      renderLayout('personal');

      expect(screen.queryByText('Step 1 of 2')).toBeNull();
      expect(screen.queryByTestId('step-circle-personal')).toBeNull();
      expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
    });

    it('asks with the edit wording', () => {
      renderLayout('personal');

      fireEvent.press(screen.getByRole('button', { name: 'Close' }));

      // Create still asks 'Close patient registration?' — the X test above.
      expect(screen.getByText('Close without saving?')).toBeTruthy();
      expect(screen.queryByText('Close patient registration?')).toBeNull();
    });

    it('keeps the edit chrome after the store resets', () => {
      renderLayout('personal');

      // A save or a discard resets the store while the screen animates out.
      act(() => {
        useRegistrationDraftStore.setState({ mode: 'create' });
      });

      expect(screen.queryByText('Step 1 of 2')).toBeNull();
    });
  });

  describe('the hardware-back guard', () => {
    it('is armed on step 1 while it is on show', () => {
      renderLayout('personal');

      expect(armedWith()).toBe(true);
    });

    it('is not armed on step 2 — there, back and the Back button both step back', () => {
      renderLayout('address');

      expect(armedWith()).toBe(false);
    });

    it('is armed on the address step during an edit', () => {
      // An edit opens the address step straight on top of the screen it came
      // from, so back from it leaves the edit.
      useRegistrationDraftStore.setState({
        mode: 'edit',
        editOrigin: 'PatientRegistered',
        patientUuid: PATIENT_UUID,
      });

      renderLayout('address');

      expect(armedWith()).toBe(true);
    });

    it('is not armed once the draft is empty', () => {
      // A successful save empties the store and then leaves; the guard must
      // let that exit through.
      useRegistrationDraftStore.setState({ patientUuid: null });

      renderLayout('personal');

      expect(armedWith()).toBe(false);
    });

    it('is not armed on step 1 once step 2 is on top of it', () => {
      mockIsFocused = false;

      renderLayout('personal');

      // THE DOUBLE-DIALOG BUG. Both steps render this layout, so while the
      // user is on step 2 there are two mounted and two dialog Modals in the
      // tree. Confirming the discard on step 2 calls popTo('Home'), which
      // removes step 1 as well — and step 1's guard, if still armed, opened
      // its own copy of the dialog on the way out. Focus is what tells them
      // apart: only the screen on show guards the gesture.
      expect(armedWith()).toBe(false);
    });

    it.each([
      ['step 1 in create', 'create', 'personal', 'Close patient registration?'],
      ['the open step in an edit', 'edit', 'address', 'Close without saving?'],
    ] as const)('asks first when Back is pressed on %s', (_name, mode, step, question) => {
      useRegistrationDraftStore.setState({
        mode,
        editOrigin: mode === 'edit' ? 'PatientRegistered' : null,
      });
      renderLayout(step);

      const onBack = guard.mock.calls.at(-1)?.[1];
      act(() => onBack?.({ data: { action: { type: 'GO_BACK' } } } as never));

      expect(screen.getByText(question)).toBeTruthy();
    });
  });

  describe('during a save or a discard', () => {
    it('the X does nothing while a save is running', () => {
      useRegistrationDraftStore.setState({ isSaving: true });
      renderLayout();

      fireEvent.press(screen.getByRole('button', { name: 'Close' }));

      expect(screen.queryByText('Close patient registration?')).toBeNull();
    });

    it('Back does nothing while a save is running', () => {
      useRegistrationDraftStore.setState({
        isSaving: true,
        mode: 'edit',
        editOrigin: 'PatientRegistered',
        patientUuid: PATIENT_UUID,
      });
      renderLayout('personal');

      const onBack = guard.mock.calls.at(-1)?.[1];
      act(() => onBack?.({ data: { action: { type: 'GO_BACK' } } } as never));

      // An edit asks with the edit wording, so that is the text that must not show.
      expect(screen.queryByText('Close without saving?')).toBeNull();
    });

    it('Back does nothing once Yes was pressed', () => {
      (discardCapturedPhoto as jest.Mock).mockReturnValueOnce(new Promise<void>(() => {}));
      renderLayout('personal');
      fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

      // The discard has emptied the store, so only the discard's own flag can hold the dialog back.
      const onBack = guard.mock.calls.at(-1)?.[1];
      act(() => onBack?.({ data: { action: { type: 'GO_BACK' } } } as never));

      expect(screen.queryByText('Close patient registration?')).toBeNull();
    });

    it('a second Yes does nothing while the discard runs', async () => {
      useRegistrationDraftStore.setState({
        mode: 'edit',
        editOrigin: 'PatientRegistered',
        patientUuid: PATIENT_UUID,
      });
      // A real delete is slower than a second run; hold it open so the second run finishes first.
      let finishTheDelete: () => void = () => {};
      (discardCapturedPhoto as jest.Mock).mockReturnValueOnce(
        new Promise<void>((resolve) => {
          finishTheDelete = resolve;
        }),
      );
      renderLayout('personal');
      fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      const yes = screen.getByRole('button', { name: 'Yes' });

      // One act, so both taps land before the screen redraws: only the ref can stop the second.
      act(() => {
        fireEvent.press(yes);
        fireEvent.press(yes);
      });
      await act(async () => {});
      await act(async () => {
        finishTheDelete();
      });

      // A second run would read the cleared store and send the edit to Home.
      await waitFor(() =>
        expect(mockPopTo).toHaveBeenCalledWith('PatientRegistered', { patientUuid: PATIENT_UUID }),
      );
      expect(mockPopTo).not.toHaveBeenCalledWith('Home');
    });

    it('holds Back on step 2 once Yes was pressed', () => {
      (discardCapturedPhoto as jest.Mock).mockReturnValueOnce(new Promise<void>(() => {}));
      renderLayout('address');

      expect(armedWith()).toBe(false);

      fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

      expect(armedWith()).toBe(true);
    });

    // Once the discard ends the layout leaves; a guard still armed would block its own popTo.
    it('stands the guard down once the discard has finished', async () => {
      renderLayout('address');

      fireEvent.press(screen.getByRole('button', { name: 'Close' }));
      fireEvent.press(screen.getByRole('button', { name: 'Yes' }));

      await waitFor(() => expect(mockPopTo).toHaveBeenCalledWith('Home'));
      expect(armedWith()).toBe(false);
    });
  });
});
