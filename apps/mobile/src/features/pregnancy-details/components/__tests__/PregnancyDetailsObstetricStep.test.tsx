import '@/core/i18n';
import type { ComponentType, ReactNode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form';
import type { ReactTestInstance } from 'react-test-renderer';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
} from '../../domain/pregnancyDetailsForm.schema';
import { RISK_FACTORS } from '../../domain/riskFactors';
import { PregnancyDetailsDateField } from '../PregnancyDetailsDateField';
import { PregnancyDetailsGravidaCard } from '../PregnancyDetailsGravidaCard';
import { PregnancyDetailsObstetricStep } from '../PregnancyDetailsObstetricStep';
import { PregnancyDetailsTextField } from '../PregnancyDetailsTextField';
import {
  createFieldOffsetRecorder,
  PregnancyDetailsFieldOffsetsProvider,
  type PregnancyDetailsFieldOffsets,
} from '../pregnancyDetailsFieldOffsets';
import { PregnancyDetailsRiskChip } from '../PregnancyDetailsRiskChip';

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

const renderStep = () =>
  render(
    <Harness>
      <PregnancyDetailsObstetricStep />
    </Harness>,
  );

const lmp = () => propsOf(PregnancyDetailsDateField, 'Last menstrual period');
const eddBox = () => screen.getByLabelText('Expected date of delivery');

const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 100, height: 40 } } });

/** The nearest ancestor with an onLayout (PatientAddressInfoScreen.test.tsx:282-293). */
function blockHolding(field: ReactTestInstance): ReactTestInstance {
  let current = field.parent;
  while (current && typeof current.props.onLayout !== 'function') current = current.parent;
  if (!current) throw new Error('no ancestor with an onLayout');
  return current;
}

describe('PregnancyDetailsObstetricStep', () => {
  describe('LMP and EDD', () => {
    it('shows DD-MM-YY placeholders, and an EDD box that takes no typing', () => {
      renderStep();

      expect(lmp().placeholder).toBe('DD-MM-YY');
      expect(eddBox().props.placeholder).toBe('DD-MM-YY');
      expect(eddBox().props.editable).toBe(false);
    });

    it('sets the EDD 280 days after a picked LMP', () => {
      renderStep();

      act(() => lmp().onChange('01/06/2026'));

      expect(form.getValues('obstetric.lmp')).toBe('01/06/2026');
      expect(form.getValues('obstetric.edd')).toBe('08/03/2027');
      expect(eddBox().props.value).toBe('08-03-27');
    });

    it('clears the LMP error on a pick', () => {
      renderStep();
      act(() => {
        form.setError('obstetric.lmp', { type: 'custom', message: 'lmp error' });
      });
      expect(lmp().error).toBe('lmp error');

      act(() => lmp().onChange('01/06/2026'));

      expect(lmp().error).toBeUndefined();
    });
  });

  describe('births, abortions and gravida', () => {
    const card = () => screen.UNSAFE_getByType(PregnancyDetailsGravidaCard).props;

    it('keeps digits only, two for births and one for abortions', () => {
      renderStep();

      fireEvent.changeText(screen.getByLabelText('Parity'), '1a2');
      fireEvent.changeText(screen.getByLabelText('Total abortions'), '-3');

      expect(form.getValues('obstetric.births')).toBe('12');
      expect(form.getValues('obstetric.abortions')).toBe('3');
      expect(screen.getByLabelText('Parity').props.maxLength).toBe(2);
      expect(screen.getByLabelText('Total abortions').props.maxLength).toBe(1);
    });

    it('shows gravida 1 with both boxes empty, then births + abortions + 1', () => {
      renderStep();
      expect(card().value).toBe('1');

      fireEvent.changeText(screen.getByLabelText('Parity'), '2');
      fireEvent.changeText(screen.getByLabelText('Total abortions'), '1');

      expect(card().value).toBe('4');
    });

    it('clears the births error and the gravida error when births change', () => {
      renderStep();
      act(() => {
        form.setError('obstetric.births', { type: 'custom', message: 'births error' });
        form.setError('root.gravida', { type: 'custom', message: 'gravida error' });
      });
      expect(screen.getByText('births error')).toBeTruthy();
      expect(card().error).toBe('gravida error');

      fireEvent.changeText(screen.getByLabelText('Parity'), '2');

      expect(screen.queryByText('births error')).toBeNull();
      expect(card().error).toBeUndefined();
    });

    it('clears the abortions error and the gravida error when abortions change', () => {
      renderStep();
      act(() => {
        form.setError('obstetric.abortions', { type: 'custom', message: 'abortions error' });
        form.setError('root.gravida', { type: 'custom', message: 'gravida error' });
      });
      expect(screen.getByText('abortions error')).toBeTruthy();
      expect(card().error).toBe('gravida error');

      fireEvent.changeText(screen.getByLabelText('Total abortions'), '1');

      expect(screen.queryByText('abortions error')).toBeNull();
      expect(card().error).toBeUndefined();
    });
  });

  describe('risk factors', () => {
    const chipLabels = () =>
      screen.UNSAFE_getAllByType(PregnancyDetailsRiskChip).map((chip) => chip.props.label);

    it('shows the heading and all 39 legacy factors, in list order', () => {
      renderStep();

      expect(screen.getByText('Risk factors')).toBeTruthy();
      expect(chipLabels()).toEqual(RISK_FACTORS);
    });

    it('narrows the chips to the search', () => {
      renderStep();

      fireEvent.changeText(screen.getByLabelText('Search risk factors'), 'syph');

      expect(chipLabels()).toEqual(['Syphilis']);
    });

    it('picks in tap order, and a second tap drops the pick', () => {
      renderStep();

      fireEvent.press(screen.getByLabelText('Add Syphilis'));
      fireEvent.press(screen.getByLabelText('Add Malpresentation'));
      expect(form.getValues('obstetric.riskFactors')).toEqual(['Syphilis', 'Malpresentation']);

      fireEvent.press(screen.getByLabelText('Remove Syphilis'));
      expect(form.getValues('obstetric.riskFactors')).toEqual(['Malpresentation']);
    });

    it('keeps a pick that the search hides', () => {
      renderStep();
      fireEvent.press(screen.getByLabelText('Add Syphilis'));

      fireEvent.changeText(screen.getByLabelText('Search risk factors'), 'malp');

      expect(chipLabels()).toEqual(['Malpresentation']);
      expect(form.getValues('obstetric.riskFactors')).toEqual(['Syphilis']);
    });
  });

  describe('other risk factors', () => {
    const otherBox = () => screen.getByLabelText('Other risk factors');
    const pressAdd = () =>
      fireEvent.press(screen.getByRole('button', { name: 'Add other risk factor' }));

    it('turns the typed text into a selected chip and empties the box', () => {
      renderStep();

      fireEvent.changeText(otherBox(), 'Fever');
      pressAdd();

      expect(form.getValues('obstetric.otherRiskFactors')).toEqual(['Fever']);
      expect(screen.getByLabelText('Remove Fever')).toBeTruthy();
      expect(otherBox().props.value).toBe('');
    });

    it('keeps the typed text in the form, so it outlives the step', () => {
      const { rerender } = renderStep();

      fireEvent.changeText(otherBox(), 'Anaemia');
      expect(form.getValues('obstetric.otherRiskDraft')).toBe('Anaemia');

      rerender(<Harness>{null}</Harness>);
      rerender(
        <Harness>
          <PregnancyDetailsObstetricStep />
        </Harness>,
      );

      expect(otherBox().props.value).toBe('Anaemia');
    });

    it('adds nothing for an empty box', () => {
      renderStep();

      pressAdd();

      expect(form.getValues('obstetric.otherRiskFactors')).toEqual([]);
    });

    it('drops an added factor when its chip is tapped', () => {
      renderStep();
      fireEvent.changeText(otherBox(), 'Fever');
      pressAdd();

      fireEvent.press(screen.getByLabelText('Remove Fever'));

      expect(form.getValues('obstetric.otherRiskFactors')).toEqual([]);
      expect(screen.queryByLabelText('Remove Fever')).toBeNull();
    });

    it('keeps letters, digits, ",.-" and spaces, up to 300', () => {
      renderStep();

      fireEvent.changeText(otherBox(), 'Low BP, 2-3 times!');

      expect(otherBox().props.value).toBe('Low BP, 2-3 times');
      expect(otherBox().props.maxLength).toBe(300);
    });
  });

  describe('field offsets', () => {
    it('reports the LMP row and the counts row under their paths', () => {
      const offsets: PregnancyDetailsFieldOffsets = {};
      render(
        <PregnancyDetailsFieldOffsetsProvider value={createFieldOffsetRecorder(offsets)}>
          <Harness>
            <PregnancyDetailsObstetricStep />
          </Harness>
        </PregnancyDetailsFieldOffsetsProvider>,
      );
      const births = screen
        .UNSAFE_getAllByType(PregnancyDetailsTextField)
        .find((field) => field.props.label === 'Parity');
      if (births === undefined) throw new Error('no Parity field');

      const lmpField = screen.UNSAFE_getAllByType(PregnancyDetailsDateField)[0];

      fireEvent(blockHolding(lmpField), 'layout', layout(0));
      fireEvent(blockHolding(births), 'layout', layout(150));

      expect(offsets).toEqual({
        'obstetric.lmp': 0,
        'obstetric.births': 150,
        'obstetric.abortions': 150,
      });
    });
  });
});
