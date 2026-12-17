import '@/core/i18n';
import type { ComponentType, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form';
import type { ReactTestInstance } from 'react-test-renderer';
import { showToast } from '@/core/utils/toast';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
} from '../../domain/pregnancyDetailsForm.schema';
import type { ProviderSummary } from '../../stores/useFacilityDoctors';
import { PregnancyDetailsAdmissionStep } from '../PregnancyDetailsAdmissionStep';
import { PregnancyDetailsDateField } from '../PregnancyDetailsDateField';
import { PregnancyDetailsDoctorField } from '../PregnancyDetailsDoctorField';
import { DOCTOR_LIST_GAP } from '../PregnancyDetailsDoctorList';
import { PregnancyDetailsTimeField } from '../PregnancyDetailsTimeField';
import {
  createFieldOffsetRecorder,
  PregnancyDetailsFieldOffsetsProvider,
  type PregnancyDetailsFieldOffsets,
} from '../pregnancyDetailsFieldOffsets';

// The real toast does nothing under jest, so "toast shown" could not be asserted.
jest.mock('@/core/utils/toast', () => ({ showToast: jest.fn() }));

const ASHA: ProviderSummary = {
  uuid: 'p-1',
  identifier: null,
  given_name: 'Asha',
  family_name: 'Rao',
  role: 'Organizational: Doctor',
  useruuid: 'u-1',
};
const RAVI: ProviderSummary = {
  ...ASHA,
  uuid: 'p-2',
  given_name: 'Ravi',
  family_name: 'Kumar',
  useruuid: 'u-2',
};

const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 100, height: 40 } } });

/** The nearest ancestor with an onLayout (PatientAddressInfoScreen.test.tsx:282-293). */
function blockHolding(field: ReactTestInstance): ReactTestInstance {
  let current = field.parent;
  while (current && typeof current.props.onLayout !== 'function') current = current.parent;
  if (!current) throw new Error('no ancestor with an onLayout');
  return current;
}

/** The form the step writes to, caught from the harness on each render. */
let form!: UseFormReturn<PregnancyDetailsFormValues>;

/** The screen's FormProvider and nothing else, as the step sees it on screen. */
function Harness({ children }: { children: ReactNode }) {
  form = useForm<PregnancyDetailsFormValues>({ defaultValues: EMPTY_PREGNANCY_DETAILS_FORM });
  return <FormProvider {...form}>{children}</FormProvider>;
}

/** The props the step gave the one field of `type` labelled `label`. */
function propsOf<P extends { label: string }>(type: ComponentType<P>, label: string): P {
  const node = screen.UNSAFE_getAllByType(type).find((found) => found.props.label === label);
  if (node === undefined) throw new Error(`No field labelled ${label}`);
  return node.props as P;
}

const renderStep = (doctors: ProviderSummary[] = [ASHA, RAVI]) =>
  render(
    <Harness>
      <PregnancyDetailsAdmissionStep doctors={doctors} />
    </Harness>,
  );

describe('PregnancyDetailsAdmissionStep', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('admission date and time', () => {
    it('shows the Figma placeholders', () => {
      renderStep();

      expect(propsOf(PregnancyDetailsDateField, 'Admission date').placeholder).toBe(
        'Select admission date',
      );
      expect(propsOf(PregnancyDetailsTimeField, 'Admission time').placeholder).toBe(
        'Select admission time',
      );
    });

    it('writes a picked date into the form and shows it back', () => {
      renderStep();

      act(() => propsOf(PregnancyDetailsDateField, 'Admission date').onChange('13/12/2026'));

      expect(form.getValues('admission.admissionDate')).toBe('13/12/2026');
      expect(propsOf(PregnancyDetailsDateField, 'Admission date').value).toBe('13/12/2026');
    });

    it('writes a picked time as stored, trailing space kept', () => {
      renderStep();

      act(() => propsOf(PregnancyDetailsTimeField, 'Admission time').onChange('09:05 '));

      expect(form.getValues('admission.admissionTime')).toBe('09:05 ');
    });

    it('clears only the error of the field that was picked', () => {
      renderStep();
      act(() => {
        form.setError('admission.admissionDate', { type: 'custom', message: 'date error' });
        form.setError('admission.admissionTime', { type: 'custom', message: 'time error' });
      });
      expect(propsOf(PregnancyDetailsDateField, 'Admission date').error).toBe('date error');

      act(() => propsOf(PregnancyDetailsDateField, 'Admission date').onChange('13/12/2026'));

      expect(propsOf(PregnancyDetailsDateField, 'Admission date').error).toBeUndefined();
      expect(propsOf(PregnancyDetailsTimeField, 'Admission time').error).toBe('time error');

      act(() => propsOf(PregnancyDetailsTimeField, 'Admission time').onChange('09:05 '));

      expect(propsOf(PregnancyDetailsTimeField, 'Admission time').error).toBeUndefined();
    });
  });

  describe('hospital ID and bed number', () => {
    it.each([
      ['Hospital ID', 'admission.hospitalId', 'AB-12 cd!9', 'AB12cd9', 10],
      ['Bed number', 'admission.bedNumber', 'b-1 2', 'b12', 3],
    ] as const)(
      '%s keeps letters and digits, up to its length',
      (label, path, typed, kept, max) => {
        renderStep();

        fireEvent.changeText(screen.getByLabelText(label), typed);

        expect(form.getValues(path)).toBe(kept);
        expect(screen.getByLabelText(label).props.maxLength).toBe(max);
        expect(screen.getByLabelText(label).props.placeholder).toBe('0');
      },
    );

    it.each(['Hospital ID', 'Bed number'])(
      '%s starts the keyboard in lower case, as the legacy box',
      (label) => {
        renderStep();

        expect(screen.getByLabelText(label).props.autoCapitalize).toBe('none');
        expect(screen.getByLabelText(label).props.autoCorrect).toBe(false);
      },
    );
  });

  describe('doctors', () => {
    const primary = () => propsOf(PregnancyDetailsDoctorField, 'Primary doctor');
    const secondary = () => propsOf(PregnancyDetailsDoctorField, 'Secondary doctor');

    it("writes the primary doctor's id and name, and clears its error", () => {
      renderStep();
      act(() => {
        form.setError('admission.primaryDoctorName', { type: 'custom', message: 'doctor error' });
      });
      expect(primary().error).toBe('doctor error');

      act(() => primary().onSelect('u-1', 'Asha Rao'));

      expect(form.getValues('admission.primaryDoctorUuid')).toBe('u-1');
      expect(form.getValues('admission.primaryDoctorName')).toBe('Asha Rao');
      expect(primary().selectedUuid).toBe('u-1');
      expect(primary().selectedName).toBe('Asha Rao');
      expect(primary().error).toBeUndefined();
    });

    it('hides from each list the doctor picked in the other', () => {
      renderStep();

      act(() => primary().onSelect('u-1', 'Asha Rao'));
      expect(secondary().doctors).toEqual([RAVI]);

      act(() => secondary().onSelect('u-2', 'Ravi Kumar'));
      expect(primary().doctors).toEqual([ASHA]);
      expect(form.getValues('admission.secondaryDoctorUuid')).toBe('u-2');
      expect(form.getValues('admission.secondaryDoctorName')).toBe('Ravi Kumar');
    });

    it('offers Not Applicable on the secondary list only', () => {
      renderStep();

      expect(primary().showNotApplicable).toBeFalsy();
      expect(secondary().showNotApplicable).toBe(true);
    });

    it('keeps the secondary list shut, with a toast, until a primary is picked', () => {
      renderStep();

      expect(secondary().blocked).toBe(true);
      act(() => secondary().onBlockedPress?.());
      expect(showToast).toHaveBeenCalledWith('Please select the primary doctor');

      act(() => primary().onSelect('u-1', 'Asha Rao'));

      expect(secondary().blocked).toBe(false);
    });

    it('makes room under the doctors only while a list is open', () => {
      renderStep();
      expect(screen.queryByTestId('pregnancy-details-doctor-list-room')).toBeNull();

      act(() => primary().onOpenChange?.(true));
      expect(screen.getByTestId('pregnancy-details-doctor-list-room')).toBeTruthy();

      act(() => primary().onOpenChange?.(false));
      expect(screen.queryByTestId('pregnancy-details-doctor-list-room')).toBeNull();
    });

    it('makes the same room for the secondary list, the last field on the step', () => {
      renderStep();

      act(() => secondary().onOpenChange?.(true));
      expect(screen.getByTestId('pregnancy-details-doctor-list-room')).toBeTruthy();

      act(() => secondary().onOpenChange?.(false));
      expect(screen.queryByTestId('pregnancy-details-doctor-list-room')).toBeNull();
    });

    it('makes room for the whole list and the gap above it', () => {
      renderStep();

      fireEvent(screen.getByLabelText('Primary doctor'), 'focus');

      const panel = screen
        .UNSAFE_getAllByType(View)
        .find((node) => StyleSheet.flatten(node.props.style)?.maxHeight !== undefined);
      const listHeight = StyleSheet.flatten(panel?.props.style)?.maxHeight as number;
      const room = screen.getByTestId('pregnancy-details-doctor-list-room');
      expect(StyleSheet.flatten(room.props.style).height).toBe(listHeight + DOCTOR_LIST_GAP);
    });
  });

  describe('field offsets', () => {
    it('reports the date row and the doctor block under their paths', () => {
      const offsets: PregnancyDetailsFieldOffsets = {};
      render(
        <PregnancyDetailsFieldOffsetsProvider value={createFieldOffsetRecorder(offsets)}>
          <Harness>
            <PregnancyDetailsAdmissionStep doctors={[ASHA, RAVI]} />
          </Harness>
        </PregnancyDetailsFieldOffsetsProvider>,
      );
      const dateField = screen.UNSAFE_getAllByType(PregnancyDetailsDateField)[0];
      const doctorField = screen.UNSAFE_getAllByType(PregnancyDetailsDoctorField)[0];

      fireEvent(blockHolding(dateField), 'layout', layout(0));
      fireEvent(blockHolding(doctorField), 'layout', layout(300));

      expect(offsets).toEqual({
        'admission.admissionDate': 0,
        'admission.admissionTime': 0,
        'admission.primaryDoctorName': 300,
      });
    });
  });
});
