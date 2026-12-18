import '@/core/i18n';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { usePreventRemove } from '@react-navigation/native';
import { Controller, useFormContext, useFormState } from 'react-hook-form';
import { formatStoredDate, formatStoredTime, hoursAgo, weeksAgo } from '@/core/utils/datetime';
import { showToast } from '@/core/utils/toast';
import { PregnancyDetailsAdmissionStep } from '../../components/PregnancyDetailsAdmissionStep';
import {
  usePregnancyDetailsFieldOffset,
  type PregnancyDetailsFieldPath,
} from '../../components/pregnancyDetailsFieldOffsets';
import {
  MEMBRANE_OPTION_INTACT,
  MEMBRANE_OPTION_KNOWN,
  ONSET_SPONTANEOUS,
} from '../../domain/admissionValues';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
  type PregnancyDetailsSection,
} from '../../domain/pregnancyDetailsForm.schema';
import type { AdmissionSaveResult } from '../../stores/useAdmissionSave';
import { useFacilityDoctors, type ProviderSummary } from '../../stores/useFacilityDoctors';
import { usePatientDateOfBirth } from '../../stores/usePatientDateOfBirth';
import { PregnancyDetailsScreen } from '../PregnancyDetailsScreen';

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockReplace = jest.fn();
// One object for every render, as the real hook gives, so an effect that
// lists it reruns on its own deps only.
const mockNavigation = { goBack: mockGoBack, navigate: mockNavigate, replace: mockReplace };

const DISCARD_BODY =
  'Nothing you have entered on this screen has been saved yet. If you go back now, all of it will be lost.';

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  usePreventRemove: jest.fn(),
  useRoute: () => ({ params: { patientUuid: PATIENT_UUID } }),
}));

// Each step's fields have their own tests (components/__tests__); a stand-in takes their place.
jest.mock('../../components/PregnancyDetailsAdmissionStep', () => ({
  PregnancyDetailsAdmissionStep: jest.fn(mockSectionStep('admission')),
}));

jest.mock('../../components/PregnancyDetailsObstetricStep', () => ({
  PregnancyDetailsObstetricStep: jest.fn(mockSectionStep('obstetric')),
}));

jest.mock('../../components/PregnancyDetailsLabourStep', () => ({
  PregnancyDetailsLabourStep: jest.fn(mockSectionStep('labour')),
}));

// The list read has its own test (useFacilityDoctors.test.ts).
jest.mock('../../stores/useFacilityDoctors', () => ({ useFacilityDoctors: jest.fn() }));

// The read has its own test (usePatientDateOfBirth.test.ts). Each case sets her date of birth.
jest.mock('../../stores/usePatientDateOfBirth', () => ({ usePatientDateOfBirth: jest.fn() }));

// The save has its own test (useAdmissionSave.test.ts). Each case sets the answer.
const mockSave = jest.fn<Promise<AdmissionSaveResult>, [string, PregnancyDetailsFormValues]>();
let mockIsSaving = false;

jest.mock('../../stores/useAdmissionSave', () => ({
  useAdmissionSave: () => ({ isSaving: mockIsSaving, save: mockSave }),
}));

// The real toast does nothing under jest, so "toast shown" could not be asserted.
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));

const mockAdmissionStep = PregnancyDetailsAdmissionStep as jest.MockedFunction<
  typeof PregnancyDetailsAdmissionStep
>;
const mockDoctors = useFacilityDoctors as jest.MockedFunction<typeof useFacilityDoctors>;
const mockDob = usePatientDateOfBirth as jest.MockedFunction<typeof usePatientDateOfBirth>;
const guard = usePreventRemove as jest.MockedFunction<typeof usePreventRemove>;
/** What the screen armed the back guard with on its latest render. */
const armedWith = () => guard.mock.calls.at(-1)?.[0];
/** The latest handler the guard would run for a hardware back. */
const backHandler = () => guard.mock.calls.at(-1)?.[1];
const BACK_EVENT = { data: { action: { type: 'GO_BACK' } } };

const DOCTOR: ProviderSummary = {
  uuid: 'p-1',
  identifier: null,
  given_name: 'Asha',
  family_name: 'Rao',
  role: 'Organizational: Doctor',
  useruuid: 'u-1',
};

// A minute-precise time an hour back: inside the 15-hour window, never in the future.
const AN_HOUR_AGO = hoursAgo(1);

/** Valid today under every admission, obstetric and labour rule. */
const VALID: PregnancyDetailsFormValues = {
  ...EMPTY_PREGNANCY_DETAILS_FORM,
  admission: {
    ...EMPTY_PREGNANCY_DETAILS_FORM.admission,
    admissionDate: formatStoredDate(new Date()),
    admissionTime: '00:00 ',
    primaryDoctorUuid: 'u-1',
    primaryDoctorName: 'Asha Rao',
  },
  obstetric: {
    ...EMPTY_PREGNANCY_DETAILS_FORM.obstetric,
    lmp: formatStoredDate(weeksAgo(4)),
    births: '1',
    abortions: '0',
  },
  labour: {
    ...EMPTY_PREGNANCY_DETAILS_FORM.labour,
    labourOnset: ONSET_SPONTANEOUS,
    activeLabourDate: formatStoredDate(AN_HOUR_AGO),
    activeLabourTime: formatStoredTime(AN_HOUR_AGO),
    membraneChoice: MEMBRANE_OPTION_INTACT,
  },
};

/** What a stand-in's Fill writes. A test may swap it before tapping Fill. */
let fillValues: PregnancyDetailsFormValues = VALID;

/**
 * Stands in for one step's fields: it registers its section (so an unmount can
 * lose the values), shows the section's errors, and Fill writes `fillValues`.
 */
function mockSectionStep(section: PregnancyDetailsSection) {
  return function SectionStep() {
    const { control, setValue } = useFormContext<PregnancyDetailsFormValues>();
    const { errors } = useFormState({ control });
    const recordOffset = usePregnancyDetailsFieldOffset();
    const fieldErrors = (errors[section] ?? {}) as Record<string, { message?: string } | undefined>;
    const messages = Object.values(fieldErrors).map((error) => error?.message ?? '');
    const gravidaError = errors.root?.gravida?.message;
    return (
      <View>
        {/* Draws nothing: it is here only to register the section. */}
        <Controller control={control} name={section} render={() => <></>} />
        <Text>{`${section} step`}</Text>
        {messages.map((message, index) => (
          <Text key={index}>{message}</Text>
        ))}
        {gravidaError !== undefined && <Text>{gravidaError}</Text>}
        {Object.keys(EMPTY_PREGNANCY_DETAILS_FORM[section]).map((field) => {
          const path = `${section}.${field}` as PregnancyDetailsFieldPath;
          return <View key={path} testID={path} onLayout={recordOffset(path)} />;
        })}
        <Pressable
          accessibilityRole="button"
          onPress={() => setValue(section, fillValues[section])}
        >
          <Text>{`Fill ${section}`}</Text>
        </Pressable>
      </View>
    );
  };
}

/** Fills the step on screen, if its stand-in can, and taps Continue. */
function completeStep() {
  const fill = screen.queryByRole('button', { name: /^Fill / });
  if (fill !== null) fireEvent.press(fill);
  fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
}

/** From step 1, completes each step until step `target` shows. */
async function reachStep(target: number) {
  await reachStepFrom(1, target);
}

/** From step `from`, completes each step until step `target` shows. */
async function reachStepFrom(from: number, target: number) {
  for (let next = from + 1; next <= target; next += 1) {
    completeStep();
    await screen.findByText(`Step ${next} of 4`);
  }
}

/** The footer ignores a tap this soon after a step opens; tests tap later than that. */
let mockMonotonic = 0;

describe('PregnancyDetailsScreen', () => {
  let monotonic: jest.SpyInstance;
  afterEach(() => monotonic.mockRestore());

  beforeEach(() => {
    jest.clearAllMocks();
    monotonic = jest
      .spyOn(performance, 'now')
      .mockImplementation(() => (mockMonotonic += 1000));
    mockDoctors.mockReturnValue([]);
    mockDob.mockReturnValue('1990-01-01'); // age 36: VALID's 1 birth is well inside
    fillValues = VALID;
    mockIsSaving = false;
    mockSave.mockResolvedValue({ ok: true, visitUuid: 'visit-1' });
  });

  it('opens on step 1 of 4, with Continue and no Back', () => {
    render(<PregnancyDetailsScreen />);

    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    expect(screen.getByText('Pregnancy Details')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('moves one step on with Continue and one step back with Back', async () => {
    render(<PregnancyDetailsScreen />);

    await reachStep(2);
    fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    expect(screen.getByText('Step 1 of 4')).toBeTruthy();
  });

  it('shows the review title and Start Observation on step 4', async () => {
    render(<PregnancyDetailsScreen />);

    await reachStep(4);

    expect(screen.getByText('Review pregnancy information')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start Observation' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  describe('step 1, Admission', () => {
    it('shows the Admission step on step 1 only', async () => {
      render(<PregnancyDetailsScreen />);
      expect(screen.getByText('admission step')).toBeTruthy();

      await reachStep(2);

      expect(screen.queryByText('admission step')).toBeNull();
    });

    it('gives the Admission step the facility doctors', () => {
      mockDoctors.mockReturnValue([DOCTOR]);

      render(<PregnancyDetailsScreen />);

      const calls = mockAdmissionStep.mock.calls;
      expect(calls[calls.length - 1][0]).toEqual({ doctors: [DOCTOR] });
    });

    it('stays on step 1 and shows the admission errors when Continue finds it empty', async () => {
      render(<PregnancyDetailsScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

      expect(await screen.findByText('Please select a valid admission date')).toBeTruthy();
      expect(screen.getByText('Please select a valid admission time')).toBeTruthy();
      expect(screen.getByText('Select Primary Doctor')).toBeTruthy();
      expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    });

    it('checks the admission section only: empty later steps do not stop it', async () => {
      render(<PregnancyDetailsScreen />);

      completeStep();

      expect(await screen.findByText('Step 2 of 4')).toBeTruthy();
    });
  });

  describe('step 2, Obstetric history', () => {
    it('shows the Obstetric step on step 2 only', async () => {
      render(<PregnancyDetailsScreen />);
      expect(screen.queryByText('obstetric step')).toBeNull();

      await reachStep(2);
      expect(screen.getByText('obstetric step')).toBeTruthy();

      completeStep();
      await screen.findByText('Step 3 of 4');
      expect(screen.queryByText('obstetric step')).toBeNull();
    });

    it('goes back to step 1 with Back, and keeps what was entered there', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(2);

      fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      expect(screen.getByText('admission step')).toBeTruthy();

      // No Fill this time: the admission values from the first pass are still in the form.
      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
      expect(await screen.findByText('Step 2 of 4')).toBeTruthy();
    });

    it('stays on step 2 and shows the obstetric errors when Continue finds it empty', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(2);

      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

      expect(
        await screen.findByText('Select a valid date of last menstruation period (LMP).'),
      ).toBeTruthy();
      expect(screen.getByText('Please enter the total birth count')).toBeTruthy();
      expect(screen.getByText('Please enter the total abortion count')).toBeTruthy();
      expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    });

    it('checks the obstetric section only: the empty labour section does not stop it', async () => {
      render(<PregnancyDetailsScreen />);

      await reachStep(3);

      expect(screen.getByText('Step 3 of 4')).toBeTruthy();
    });
  });

  describe('the parity-vs-age warning', () => {
    /** No date of birth is age 0, as the legacy: any count is then too high. */
    async function continueWithNoDateOfBirth() {
      mockDob.mockReturnValue(null);
      render(<PregnancyDetailsScreen />);
      await reachStep(2);
      completeStep();
      await screen.findByText('Warning');
    }

    it("reads her date of birth under the route's patient", () => {
      render(<PregnancyDetailsScreen />);

      expect(mockDob).toHaveBeenCalledWith(PATIENT_UUID);
    });

    it('asks before moving on when the counts are high for her age', async () => {
      await continueWithNoDateOfBirth();

      expect(screen.getByText(/unusually high for the mother's age/)).toBeTruthy();
      expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    });

    it('moves on to step 3 on Confirm & Submit', async () => {
      await continueWithNoDateOfBirth();

      fireEvent.press(screen.getByRole('button', { name: 'Confirm & Submit' }));

      expect(await screen.findByText('Step 3 of 4')).toBeTruthy();
      expect(screen.queryByText('Warning')).toBeNull();
    });

    it('closes and stays on step 2 on Review Details', async () => {
      await continueWithNoDateOfBirth();

      fireEvent.press(screen.getByRole('button', { name: 'Review Details' }));

      expect(screen.queryByText('Warning')).toBeNull();
      expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    });

    it('does not ask within the limit', async () => {
      render(<PregnancyDetailsScreen />);

      await reachStep(3);

      expect(screen.queryByText('Warning')).toBeNull();
    });
  });

  describe('text left in the Other risk factors box', () => {
    const TYPED_NOT_ADDED: PregnancyDetailsFormValues = {
      ...VALID,
      obstetric: { ...VALID.obstetric, otherRiskDraft: 'Anaemia' },
    };

    it('is added on Continue, as the legacy stored the typed text', async () => {
      fillValues = TYPED_NOT_ADDED;
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      const saved = mockSave.mock.calls[0][1].obstetric;
      expect(saved.otherRiskFactors).toEqual(['Anaemia']);
      expect(saved.otherRiskDraft).toBe('');
    });

    it('is not added twice, nor a repeat of one already added', async () => {
      fillValues = {
        ...VALID,
        obstetric: { ...VALID.obstetric, otherRiskFactors: ['Anaemia'], otherRiskDraft: 'Anaemia ' },
      };
      render(<PregnancyDetailsScreen />);
      await reachStep(3);
      fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      await screen.findByText('Step 2 of 4');
      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
      await screen.findByText('Step 3 of 4');
      await reachStepFrom(3, 4);

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      expect(mockSave.mock.calls[0][1].obstetric.otherRiskFactors).toEqual(['Anaemia']);
    });
  });

  describe('the gravida rule', () => {
    /** 15 + 8 + 1 = 24: each count passes its own rule, gravida fails above 20. */
    const HIGH_COUNTS: PregnancyDetailsFormValues = {
      ...VALID,
      obstetric: { ...VALID.obstetric, births: '15', abortions: '8' },
    };

    it('stays on step 2 with the gravida error on the card', async () => {
      fillValues = HIGH_COUNTS;
      render(<PregnancyDetailsScreen />);
      await reachStep(2);

      completeStep();

      expect(await screen.findByText('Gravida max limit is 20')).toBeTruthy();
      expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    });

    it('runs after Confirm & Submit too', async () => {
      fillValues = HIGH_COUNTS;
      mockDob.mockReturnValue(null);
      render(<PregnancyDetailsScreen />);
      await reachStep(2);
      completeStep();
      await screen.findByText('Warning');

      fireEvent.press(screen.getByRole('button', { name: 'Confirm & Submit' }));

      expect(await screen.findByText('Gravida max limit is 20')).toBeTruthy();
      expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    });

    it('drops the old gravida error on the next Continue', async () => {
      fillValues = HIGH_COUNTS;
      render(<PregnancyDetailsScreen />);
      await reachStep(2);
      completeStep();
      await screen.findByText('Gravida max limit is 20');

      fillValues = VALID;
      completeStep();
      await screen.findByText('Step 3 of 4');
      fireEvent.press(screen.getByRole('button', { name: 'Back' }));

      expect(screen.getByText('obstetric step')).toBeTruthy();
      expect(screen.queryByText('Gravida max limit is 20')).toBeNull();
    });

    describe('scrolls to the counts row, just above the gravida card', () => {
      let scrollTo: jest.SpyInstance;
      beforeEach(() => {
        scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
      });
      afterEach(() => scrollTo.mockRestore());

      /** Reaches step 2 and measures its counts row at y 200. */
      async function onStep2WithCountsAt200() {
        render(<PregnancyDetailsScreen />);
        await reachStep(2);
        act(() => {
          fireEvent(screen.getByTestId('obstetric.births'), 'layout', {
            nativeEvent: { layout: { x: 0, y: 200, width: 100, height: 40 } },
          });
        });
        scrollTo.mockClear();
      }

      it('on Continue', async () => {
        fillValues = HIGH_COUNTS;
        await onStep2WithCountsAt200();

        completeStep();

        await screen.findByText('Gravida max limit is 20');
        expect(scrollTo).toHaveBeenCalledWith({ y: 200 - 12, animated: true });
      });

      it('after Confirm & Submit', async () => {
        fillValues = HIGH_COUNTS;
        mockDob.mockReturnValue(null);
        await onStep2WithCountsAt200();
        completeStep();
        await screen.findByText('Warning');

        fireEvent.press(screen.getByRole('button', { name: 'Confirm & Submit' }));

        await screen.findByText('Gravida max limit is 20');
        expect(scrollTo).toHaveBeenCalledWith({ y: 200 - 12, animated: true });
      });
    });
  });

  describe('step 3, Labour details', () => {
    it('shows the Labour step on step 3 only, and moves on when it is valid', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(3);
      expect(screen.getByText('labour step')).toBeTruthy();

      completeStep();

      expect(await screen.findByText('Step 4 of 4')).toBeTruthy();
      expect(screen.queryByText('labour step')).toBeNull();
    });

    it('stays on step 3 and shows the labour errors when Continue finds it empty', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(3);

      // No Fill: the labour section is still the empty one.
      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

      expect(await screen.findByText('Please select labor onset')).toBeTruthy();
      expect(screen.getByText('Select the active labor diagnosed date')).toBeTruthy();
      expect(screen.getByText('Select the active labor diagnosed time')).toBeTruthy();
      expect(screen.getByText('Select amniotic sac ruptured membrane')).toBeTruthy();
      expect(screen.getByText('Step 3 of 4')).toBeTruthy();
    });
  });

  describe('step 4, Review', () => {
    it('shows the three cards with what was entered', async () => {
      render(<PregnancyDetailsScreen />);

      await reachStep(4);

      ['Admission', 'Obstetric history', 'Labour details'].forEach((title) =>
        expect(screen.getByText(title)).toBeTruthy(),
      );
      expect(screen.getByText('Asha Rao')).toBeTruthy();
    });

    it.each<[string, number]>([
      ['Admission', 1],
      ['Obstetric history', 2],
      ['Labour details', 3],
    ])('Edit on %s opens step %i, and Continue comes back', async (title, stepNumber) => {
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: `Edit ${title}` }));

      expect(screen.getByText(`Step ${stepNumber} of 4`)).toBeTruthy();
      expect(screen.getByText('Pregnancy Details')).toBeTruthy();
      for (let next = stepNumber + 1; next <= 4; next += 1) {
        completeStep();
        await screen.findByText(`Step ${next} of 4`);
      }
      expect(screen.getByText('Review pregnancy information')).toBeTruthy();
    });

    it('goes back to step 3 with Back', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: 'Back' }));

      expect(screen.getByText('Step 3 of 4')).toBeTruthy();
      expect(screen.getByText('labour step')).toBeTruthy();
    });
  });

  describe('discard', () => {
    const pressClose = () => fireEvent.press(screen.getByLabelText('Close pregnancy details'));

    it('X asks first, with the legacy text and Confirm / Cancel', () => {
      render(<PregnancyDetailsScreen />);

      pressClose();

      expect(screen.getByText(DISCARD_BODY)).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Confirm' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
      expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('Confirm leaves the way the screen came, never by navigate', async () => {
      render(<PregnancyDetailsScreen />);
      pressClose();

      fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

      await waitFor(() => expect(mockGoBack).toHaveBeenCalledTimes(1));
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(screen.queryByText(DISCARD_BODY)).toBeNull();
    });

    it('Cancel keeps the screen', () => {
      render(<PregnancyDetailsScreen />);
      pressClose();

      fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByText(DISCARD_BODY)).toBeNull();
      expect(mockGoBack).not.toHaveBeenCalled();
      expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    });

    it('arms the back guard while the screen is open', () => {
      render(<PregnancyDetailsScreen />);

      expect(armedWith()).toBe(true);
    });

    it('opens the same dialog on hardware back and the swipe', () => {
      render(<PregnancyDetailsScreen />);

      act(() => backHandler()?.(BACK_EVENT));

      expect(screen.getByText(DISCARD_BODY)).toBeTruthy();
      expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('takes the guard down before leaving on Confirm', async () => {
      let armedAtGoBack: boolean | undefined;
      mockGoBack.mockImplementationOnce(() => {
        armedAtGoBack = armedWith();
      });
      render(<PregnancyDetailsScreen />);
      act(() => backHandler()?.(BACK_EVENT));

      fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));

      await waitFor(() => expect(mockGoBack).toHaveBeenCalledTimes(1));
      expect(armedAtGoBack).toBe(false);
    });
  });

  describe('Start Observation', () => {
    it('saves the whole form for this patient', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      expect(mockSave).toHaveBeenCalledWith(PATIENT_UUID, VALID);
    });

    it('then replaces this screen with the Timeline, after the guard is down', async () => {
      let armedAtReplace: boolean | undefined;
      mockReplace.mockImplementationOnce(() => {
        armedAtReplace = armedWith();
      });
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('Timeline', { visitUuid: 'visit-1' }));
      expect(armedAtReplace).toBe(false);
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('does not save on the earlier steps', async () => {
      render(<PregnancyDetailsScreen />);

      await reachStep(4);

      expect(mockSave).not.toHaveBeenCalled();
    });

    it('shows the legacy toast on a failed save and stays on the review', async () => {
      mockSave.mockResolvedValueOnce({ ok: false, reason: 'failed' });
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

      await waitFor(() =>
        expect(showToast).toHaveBeenCalledWith(
          'Something went wrong. Please contact support',
          'long',
        ),
      );
      expect(mockReplace).not.toHaveBeenCalled();
      expect(armedWith()).toBe(true);
      expect(screen.getByText('Step 4 of 4')).toBeTruthy();
    });

    it('says nothing and stays when the save answers busy', async () => {
      mockSave.mockResolvedValueOnce({ ok: false, reason: 'busy' });
      render(<PregnancyDetailsScreen />);
      await reachStep(4);

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      // Let the answer arrive: every promise in the press settles before a timer.
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(showToast).not.toHaveBeenCalled();
      expect(mockReplace).not.toHaveBeenCalled();
    });

    it('greys out Start Observation and blocks every way back while saving', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(4);
      mockIsSaving = true;
      screen.rerender(<PregnancyDetailsScreen />);

      expect(
        screen.getByRole('button', { name: 'Start Observation' }).props.accessibilityState.disabled,
      ).toBe(true);

      act(() => backHandler()?.(BACK_EVENT));
      fireEvent.press(screen.getByLabelText('Close pregnancy details'));
      fireEvent.press(screen.getByRole('button', { name: 'Back' }));

      expect(showToast).toHaveBeenCalledTimes(3);
      expect(showToast).toHaveBeenCalledWith('Saving admission details. Please wait.');
      expect(screen.queryByText(DISCARD_BODY)).toBeNull();
      expect(screen.getByText('Step 4 of 4')).toBeTruthy();
    });

    it('ignores the second tap of a double tap on Continue, so Review is seen', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(3);
      monotonic.mockReturnValue((mockMonotonic += 10_000));
      completeStep();
      await screen.findByText('Step 4 of 4');

      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(mockSave).not.toHaveBeenCalled();

      monotonic.mockReturnValue(mockMonotonic + 500);
      fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));
      await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
    });

    it("blocks Review's Edit while saving too", async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(4);
      mockIsSaving = true;
      screen.rerender(<PregnancyDetailsScreen />);

      fireEvent.press(screen.getByRole('button', { name: 'Edit Admission' }));

      expect(showToast).toHaveBeenCalledWith('Saving admission details. Please wait.');
      expect(screen.getByText('Step 4 of 4')).toBeTruthy();
    });

    describe('checks every section again first, as the legacy checks every rule at Save', () => {
      // Only Date is faked: the clock moves, the timers the renderer waits on stay real.
      beforeEach(() => {
        jest.useFakeTimers({
          doNotFake: [
            'nextTick',
            'setImmediate',
            'clearImmediate',
            'setTimeout',
            'clearTimeout',
            'setInterval',
            'clearInterval',
            'queueMicrotask',
            'hrtime',
            'performance',
            'requestAnimationFrame',
            'cancelAnimationFrame',
            'requestIdleCallback',
            'cancelIdleCallback',
          ],
        });
      });
      afterEach(() => jest.useRealTimers());

      it('goes back to step 3 when active labour falls out of the 15 hours on Review', async () => {
        const now = new Date(2026, 11, 13, 10, 0, 0);
        jest.setSystemTime(now);
        const diagnosed = new Date(now.getTime() - (15 * 60 - 1) * 60 * 1000); // 14 h 59 min ago
        fillValues = {
          ...VALID,
          admission: { ...VALID.admission, admissionDate: formatStoredDate(now) },
          obstetric: { ...VALID.obstetric, lmp: formatStoredDate(new Date(2026, 10, 15)) },
          labour: {
            ...VALID.labour,
            activeLabourDate: formatStoredDate(diagnosed),
            activeLabourTime: formatStoredTime(diagnosed),
          },
        };
        render(<PregnancyDetailsScreen />);
        await reachStep(4);

        jest.setSystemTime(new Date(now.getTime() + 2 * 60 * 1000)); // 15 h 01 min ago now
        fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

        expect(await screen.findByText('Step 3 of 4')).toBeTruthy();
        expect(screen.getByText('Active labour diagnosis must be within last 15 hours')).toBeTruthy();
        expect(mockSave).not.toHaveBeenCalled();
      });

      it('goes back to step 1 when the admission date passes 10 days at midnight', async () => {
        const lateEvening = new Date(2026, 11, 13, 23, 59, 30);
        jest.setSystemTime(lateEvening);
        fillValues = {
          ...VALID,
          admission: {
            ...VALID.admission,
            admissionDate: formatStoredDate(new Date(2026, 11, 3)), // 10 days back: the floor
          },
          obstetric: { ...VALID.obstetric, lmp: formatStoredDate(new Date(2026, 10, 15)) },
          labour: {
            ...VALID.labour,
            activeLabourDate: formatStoredDate(new Date(2026, 11, 13)),
            activeLabourTime: '22:00 ',
          },
        };
        render(<PregnancyDetailsScreen />);
        await reachStep(4);

        jest.setSystemTime(new Date(2026, 11, 14, 0, 0, 30)); // now 11 days back
        fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

        expect(await screen.findByText('Step 1 of 4')).toBeTruthy();
        expect(
          screen.getByText('Please select a valid admission date (max 10 days ago)'),
        ).toBeTruthy();
        expect(mockSave).not.toHaveBeenCalled();
      });

      it('saves when every section still passes', async () => {
        jest.setSystemTime(new Date());
        render(<PregnancyDetailsScreen />);
        await reachStep(4);

        fireEvent.press(screen.getByRole('button', { name: 'Start Observation' }));

        await waitFor(() => expect(mockSave).toHaveBeenCalledTimes(1));
      });
    });
  });

  describe('scrolling to the first error', () => {
    let scrollTo: jest.SpyInstance;
    beforeEach(() => {
      scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo');
    });
    afterEach(() => scrollTo.mockRestore());

    const layout = (y: number) => ({
      nativeEvent: { layout: { x: 0, y, width: 100, height: 40 } },
    });

    /** Measures every field of the section on screen, 100 apart from y 100, in form order. */
    const measureSection = (section: PregnancyDetailsSection) => {
      act(() => {
        Object.keys(EMPTY_PREGNANCY_DETAILS_FORM[section]).forEach((field, index) => {
          fireEvent(screen.getByTestId(`${section}.${field}`), 'layout', layout(100 * (index + 1)));
        });
      });
    };

    it('scrolls to the primary doctor when it is the only admission field that fails', async () => {
      fillValues = {
        ...VALID,
        admission: { ...VALID.admission, primaryDoctorUuid: '', primaryDoctorName: '' },
      };
      render(<PregnancyDetailsScreen />);
      measureSection('admission'); // primaryDoctorName is the sixth: y 600

      completeStep();

      await waitFor(() =>
        expect(scrollTo).toHaveBeenLastCalledWith({ y: 600 - 12, animated: true }),
      );
      expect(screen.getByText('Select Primary Doctor')).toBeTruthy();
      expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    });

    it('scrolls to the births when they are the only obstetric field that fails', async () => {
      fillValues = { ...VALID, obstetric: { ...VALID.obstetric, births: '16' } };
      render(<PregnancyDetailsScreen />);
      await reachStep(2);
      measureSection('obstetric'); // lmp at y 100, births the third: y 300

      completeStep();

      await waitFor(() =>
        expect(scrollTo).toHaveBeenLastCalledWith({ y: 300 - 12, animated: true }),
      );
      expect(screen.getByText('Step 2 of 4')).toBeTruthy();
    });

    it('scrolls to the membrane date when it is the only labour field that fails', async () => {
      fillValues = {
        ...VALID,
        labour: {
          ...VALID.labour,
          membraneChoice: MEMBRANE_OPTION_KNOWN,
          membraneDate: '',
          membraneTime: '00:00 ',
        },
      };
      render(<PregnancyDetailsScreen />);
      await reachStep(3);
      measureSection('labour'); // membraneDate is the fifth: y 500

      completeStep();

      await waitFor(() =>
        expect(scrollTo).toHaveBeenLastCalledWith({ y: 500 - 12, animated: true }),
      );
      expect(screen.getByText('Step 3 of 4')).toBeTruthy();
    });

    it('scrolls to the highest failing labour field, not the last one measured', async () => {
      render(<PregnancyDetailsScreen />);
      await reachStep(3);
      // onLayout never fires in the test renderer, so the measures are fed in by hand.
      act(() => {
        fireEvent(screen.getByTestId('labour.membraneChoice'), 'layout', layout(300));
        fireEvent(screen.getByTestId('labour.labourOnset'), 'layout', layout(40));
      });

      // No Fill: the labour section is empty, so both fields fail.
      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

      await waitFor(() => expect(scrollTo).toHaveBeenCalled());
      expect(scrollTo).toHaveBeenCalledWith({ y: 40 - 12, animated: true });
    });

    it('scrolls on a failed step 1 too, never above the top', async () => {
      render(<PregnancyDetailsScreen />);
      act(() => {
        fireEvent(screen.getByTestId('admission.admissionDate'), 'layout', layout(5));
      });

      fireEvent.press(screen.getByRole('button', { name: 'Continue' }));

      await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true }));
      expect(screen.getByText('Step 1 of 4')).toBeTruthy();
    });

    it('does not scroll to a field when the step passes', async () => {
      render(<PregnancyDetailsScreen />);
      // Measured first, so only the pass itself can hold the scroll back.
      act(() => {
        fireEvent(screen.getByTestId('admission.admissionDate'), 'layout', layout(300));
      });

      await reachStep(2);

      expect(scrollTo).not.toHaveBeenCalledWith(expect.objectContaining({ animated: true }));
    });

    it('opens each step at its top: Continue, Back and Edit', async () => {
      render(<PregnancyDetailsScreen />);
      scrollTo.mockClear();
      const toTop = { y: 0, animated: false };

      await reachStep(2);
      expect(scrollTo).toHaveBeenLastCalledWith(toTop);

      scrollTo.mockClear();
      fireEvent.press(screen.getByRole('button', { name: 'Back' }));
      await screen.findByText('Step 1 of 4');
      expect(scrollTo).toHaveBeenLastCalledWith(toTop);

      await reachStep(4);
      scrollTo.mockClear();
      fireEvent.press(screen.getByRole('button', { name: 'Edit Obstetric history' }));
      await screen.findByText('Step 2 of 4');
      expect(scrollTo).toHaveBeenLastCalledWith(toTop);
    });
  });
});
