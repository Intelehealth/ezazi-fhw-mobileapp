import '@/core/i18n';
import { Pressable, Text, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Controller, useFormContext, useFormState } from 'react-hook-form';
import { formatStoredDate, formatStoredTime, hoursAgo, weeksAgo } from '@/core/utils/datetime';
import { PregnancyDetailsAdmissionStep } from '../../components/PregnancyDetailsAdmissionStep';
import { MEMBRANE_OPTION_INTACT, ONSET_SPONTANEOUS } from '../../domain/admissionValues';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
  type PregnancyDetailsSection,
} from '../../domain/pregnancyDetailsForm.schema';
import { useFacilityDoctors, type ProviderSummary } from '../../stores/useFacilityDoctors';
import { usePatientDateOfBirth } from '../../stores/usePatientDateOfBirth';
import { PregnancyDetailsScreen } from '../PregnancyDetailsScreen';

const mockGoBack = jest.fn();

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/**.
const PATIENT_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack }),
  useRoute: () => ({ params: { patientUuid: PATIENT_UUID } }),
}));

// The step's fields have their own tests (Steps 113-115); a stand-in takes their place.
jest.mock('../../components/PregnancyDetailsAdmissionStep', () => ({
  PregnancyDetailsAdmissionStep: jest.fn(mockSectionStep('admission')),
}));

jest.mock('../../components/PregnancyDetailsObstetricStep', () => ({
  PregnancyDetailsObstetricStep: jest.fn(mockSectionStep('obstetric')),
}));

jest.mock('../../components/PregnancyDetailsLabourStep', () => ({
  PregnancyDetailsLabourStep: jest.fn(mockSectionStep('labour')),
}));

// The list read has its own test (Step 67).
jest.mock('../../stores/useFacilityDoctors', () => ({ useFacilityDoctors: jest.fn() }));

// The read has its own test (Step 68). Each case sets her date of birth.
jest.mock('../../stores/usePatientDateOfBirth', () => ({ usePatientDateOfBirth: jest.fn() }));

const mockAdmissionStep = PregnancyDetailsAdmissionStep as jest.MockedFunction<
  typeof PregnancyDetailsAdmissionStep
>;
const mockDoctors = useFacilityDoctors as jest.MockedFunction<typeof useFacilityDoctors>;
const mockDob = usePatientDateOfBirth as jest.MockedFunction<typeof usePatientDateOfBirth>;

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
  for (let next = 2; next <= target; next += 1) {
    completeStep();
    await screen.findByText(`Step ${next} of 4`);
  }
}

describe('PregnancyDetailsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDoctors.mockReturnValue([]);
    mockDob.mockReturnValue('1990-01-01'); // age 36: VALID's 1 birth is well inside
    fillValues = VALID;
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

  it('leaves through the X', () => {
    render(<PregnancyDetailsScreen />);

    fireEvent.press(screen.getByLabelText('Close pregnancy details'));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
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
  });
});
