import '@/core/i18n';
import { Pressable, Text, View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useFormContext, useFormState } from 'react-hook-form';
import { formatStoredDate, weeksAgo } from '@/core/utils/datetime';
import { PregnancyDetailsAdmissionStep } from '../../components/PregnancyDetailsAdmissionStep';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
  type PregnancyDetailsSection,
} from '../../domain/pregnancyDetailsForm.schema';
import { useFacilityDoctors, type ProviderSummary } from '../../stores/useFacilityDoctors';
import { PregnancyDetailsScreen } from '../PregnancyDetailsScreen';

const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ goBack: mockGoBack }),
}));

// The step's fields have their own tests (Steps 113-115); a stand-in takes their place.
jest.mock('../../components/PregnancyDetailsAdmissionStep', () => ({
  PregnancyDetailsAdmissionStep: jest.fn(mockSectionStep('admission')),
}));

// The list read has its own test (Step 67).
jest.mock('../../stores/useFacilityDoctors', () => ({ useFacilityDoctors: jest.fn() }));

const mockAdmissionStep = PregnancyDetailsAdmissionStep as jest.MockedFunction<
  typeof PregnancyDetailsAdmissionStep
>;
const mockDoctors = useFacilityDoctors as jest.MockedFunction<typeof useFacilityDoctors>;

const DOCTOR: ProviderSummary = {
  uuid: 'p-1',
  identifier: null,
  given_name: 'Asha',
  family_name: 'Rao',
  role: 'Organizational: Doctor',
  useruuid: 'u-1',
};

/** Valid today under every admission and obstetric rule. Labour stays empty here. */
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
};

/** What a stand-in's Fill writes. A test may swap it before tapping Fill. */
let fillValues: PregnancyDetailsFormValues = VALID;

/**
 * Stands in for one step's fields. It shows the section's error texts, and its
 * Fill button writes that section of `fillValues` into the screen's form.
 */
function mockSectionStep(section: PregnancyDetailsSection) {
  return function SectionStep() {
    const { control, setValue } = useFormContext<PregnancyDetailsFormValues>();
    const { errors } = useFormState({ control });
    const fieldErrors = (errors[section] ?? {}) as Record<string, { message?: string } | undefined>;
    const messages = Object.values(fieldErrors).map((error) => error?.message ?? '');
    return (
      <View>
        <Text>{`${section} step`}</Text>
        {messages.map((message, index) => (
          <Text key={index}>{message}</Text>
        ))}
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
});
