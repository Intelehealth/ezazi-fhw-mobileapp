import '@/core/i18n';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { FormProvider, useForm, type UseFormReturn } from 'react-hook-form';
import type { ReactTestInstance } from 'react-test-renderer';
import {
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
} from '../../domain/pregnancyDetailsForm.schema';
import { PregnancyDetailsChoiceButton } from '../PregnancyDetailsChoiceButton';
import { PregnancyDetailsDateField } from '../PregnancyDetailsDateField';
import { PregnancyDetailsLabourStep } from '../PregnancyDetailsLabourStep';
import { PregnancyDetailsTimeField } from '../PregnancyDetailsTimeField';
import {
  createFieldOffsetRecorder,
  PregnancyDetailsFieldOffsetsProvider,
  type PregnancyDetailsFieldOffsets,
} from '../pregnancyDetailsFieldOffsets';

type Labour = PregnancyDetailsFormValues['labour'];

/** The form the step under test writes into. Set on every render of the harness. */
let form!: UseFormReturn<PregnancyDetailsFormValues>;

function Harness({ labour }: { labour: Partial<Labour> }) {
  const methods = useForm<PregnancyDetailsFormValues>({
    defaultValues: {
      ...EMPTY_PREGNANCY_DETAILS_FORM,
      labour: { ...EMPTY_PREGNANCY_DETAILS_FORM.labour, ...labour },
    },
  });
  form = methods;
  return (
    <FormProvider {...methods}>
      <PregnancyDetailsLabourStep />
    </FormProvider>
  );
}

const renderStep = (labour: Partial<Labour> = {}) => render(<Harness labour={labour} />);

/** The choice button drawn with `label`. Found by type, so its insides do not matter here. */
function choice(label: string) {
  const found = screen
    .UNSAFE_getAllByType(PregnancyDetailsChoiceButton)
    .find((button) => button.props.label === label);
  if (found === undefined) throw new Error(`no choice "${label}"`);
  return found;
}

const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 100, height: 40 } } });

/** What `scale(value)` gives in this test's window. */
function expectedScale(value: number): number {
  let scaled = Number.NaN;
  function Probe() {
    scaled = useResponsive().scale(value);
    return null;
  }
  render(<Probe />);
  return scaled;
}

/** The nearest ancestor with an onLayout (PatientAddressInfoScreen.test.tsx:282-293). */
function blockHolding(field: ReactTestInstance): ReactTestInstance {
  let current = field.parent;
  while (current && typeof current.props.onLayout !== 'function') current = current.parent;
  if (!current) throw new Error('no ancestor with an onLayout');
  return current;
}

describe('PregnancyDetailsLabourStep', () => {
  describe('labour onset', () => {
    it('shows the heading and two choices, neither picked', () => {
      renderStep();

      expect(screen.getByText('Labour onset')).toBeTruthy();
      expect(choice('Spontaneous').props.selected).toBe(false);
      expect(choice('Induced').props.selected).toBe(false);
    });

    it('stores the picked onset as the legacy text', () => {
      renderStep();

      act(() => choice('Spontaneous').props.onPress());
      expect(form.getValues('labour.labourOnset')).toBe('Spontaneous');
      expect(choice('Spontaneous').props.selected).toBe(true);

      act(() => choice('Induced').props.onPress());
      expect(form.getValues('labour.labourOnset')).toBe('Induced');
      expect(choice('Spontaneous').props.selected).toBe(false);
    });

    it('names each choice with its group for a screen reader', () => {
      renderStep();

      expect(choice('Induced').props.accessibilityLabel).toBe('Labour onset, Induced');
    });

    it('shows the onset error and clears it on a pick', () => {
      renderStep();
      act(() => form.setError('labour.labourOnset', { message: 'Please select labor onset ' }));
      // The matcher trims the node's text, so the legacy trailing space is left off here.
      expect(screen.getByText('Please select labor onset')).toBeTruthy();

      act(() => choice('Spontaneous').props.onPress());

      expect(screen.queryByText('Please select labor onset')).toBeNull();
    });

    it('outlines both onset choices in red while the error shows', () => {
      renderStep();
      act(() => form.setError('labour.labourOnset', { message: 'Please select labor onset ' }));

      expect(choice('Spontaneous').props.error).toBe(true);
      expect(choice('Induced').props.error).toBe(true);
      expect(choice('Known').props.error).toBe(false);

      act(() => choice('Induced').props.onPress());

      expect(choice('Spontaneous').props.error).toBe(false);
      expect(choice('Induced').props.error).toBe(false);
    });

    it('sits 26 Figma points under its heading', () => {
      renderStep();

      // The nearest block above the button that sets a top margin: the onset row.
      let row = choice('Spontaneous').parent;
      while (row && StyleSheet.flatten(row.props.style)?.marginTop === undefined) row = row.parent;
      expect(StyleSheet.flatten(row?.props.style).marginTop).toBe(expectedScale(19.5));
    });
  });

  describe('active labour', () => {
    // [0]: the ruptured membrane row adds a second date and time field, only for Known.
    const dateField = () => screen.UNSAFE_getAllByType(PregnancyDetailsDateField)[0];
    const timeField = () => screen.UNSAFE_getAllByType(PregnancyDetailsTimeField)[0];

    it('shows the date and time fields with their labels, placeholders and stored values', () => {
      renderStep({ activeLabourDate: '13/12/2026', activeLabourTime: '08:00 ' });

      expect(dateField().props).toMatchObject({
        label: 'Active labour diagnosed date',
        placeholder: 'DD-MM-YY',
        value: '13/12/2026',
      });
      expect(timeField().props).toMatchObject({
        label: 'Active labour diagnosed time',
        placeholder: '00:00',
        value: '08:00 ',
      });
    });

    it('stores a picked date and clears its error', () => {
      renderStep();
      act(() =>
        form.setError('labour.activeLabourDate', {
          message: 'Select the active labor diagnosed date',
        }),
      );
      expect(dateField().props.error).toBe('Select the active labor diagnosed date');

      act(() => dateField().props.onChange('12/12/2026'));

      expect(form.getValues('labour.activeLabourDate')).toBe('12/12/2026');
      expect(dateField().props.error).toBeUndefined();
    });

    it('stores a picked time, trailing space kept, and clears its error', () => {
      renderStep();
      act(() =>
        form.setError('labour.activeLabourTime', {
          message: 'Active labour diagnosis must be within last 15 hours',
        }),
      );

      act(() => timeField().props.onChange('07:30 '));

      expect(form.getValues('labour.activeLabourTime')).toBe('07:30 ');
      expect(timeField().props.error).toBeUndefined();
    });
  });

  describe('ruptured membrane', () => {
    const dateFields = () => screen.UNSAFE_getAllByType(PregnancyDetailsDateField);

    it('shows Known, Unknown and Intact in that order, none picked, and no date row', () => {
      renderStep();

      const labels = screen
        .UNSAFE_getAllByType(PregnancyDetailsChoiceButton)
        .slice(2)
        .map((button) => button.props.label);
      expect(labels).toEqual(['Known', 'Unknown', 'Intact']);
      expect(choice('Unknown').props.glyph).toBe('?');
      expect(choice('Known').props.selected).toBe(false);
      expect(dateFields()).toHaveLength(1);
    });

    it('stores the option text and shows the date and time row only for Known', () => {
      renderStep();

      act(() => choice('Known').props.onPress());
      expect(form.getValues('labour.membraneChoice')).toBe('Known');
      expect(dateFields()[1].props).toMatchObject({
        label: 'Ruptured membrane date',
        placeholder: 'DD-MM-YY',
      });
      expect(screen.UNSAFE_getAllByType(PregnancyDetailsTimeField)[1].props.label).toBe(
        'Ruptured membrane time',
      );

      act(() => choice('Unknown').props.onPress());
      expect(form.getValues('labour.membraneChoice')).toBe('Unknown');
      expect(dateFields()).toHaveLength(1);
    });

    it('clears the date and time, and their errors, when leaving Known', () => {
      renderStep({ membraneChoice: 'Known', membraneDate: '12/12/2026', membraneTime: '07:30 ' });
      act(() =>
        form.setError('labour.membraneTime', {
          message: 'Select a valid amniotic sac ruptured time',
        }),
      );

      act(() => choice('Intact').props.onPress());

      expect(form.getValues('labour')).toMatchObject({
        membraneChoice: 'Intact',
        membraneDate: '',
        membraneTime: '',
      });
      expect(form.getFieldState('labour.membraneTime').error).toBeUndefined();
    });

    it('keeps the date and time when Known is picked again', () => {
      renderStep({ membraneChoice: 'Known', membraneDate: '12/12/2026', membraneTime: '07:30 ' });

      act(() => choice('Known').props.onPress());

      expect(form.getValues('labour.membraneDate')).toBe('12/12/2026');
    });

    describe('Known date and time', () => {
      // [1]: [0] is the active labour field.
      const membraneDate = () => dateFields()[1];
      const membraneTime = () => screen.UNSAFE_getAllByType(PregnancyDetailsTimeField)[1];

      /** Known picked, with an error on both the date and the time. */
      function renderKnownWithErrors() {
        renderStep({ membraneChoice: 'Known' });
        act(() => {
          form.setError('labour.membraneDate', {
            message: 'Select amniotic sac ruptured date',
          });
          form.setError('labour.membraneTime', {
            message: 'Select a valid amniotic sac ruptured time',
          });
        });
      }

      it('stores a picked date and clears only its own error', () => {
        renderKnownWithErrors();

        act(() => membraneDate().props.onChange('12/12/2026'));

        expect(form.getValues('labour.membraneDate')).toBe('12/12/2026');
        expect(membraneDate().props.error).toBeUndefined();
        expect(membraneTime().props.error).toBe('Select a valid amniotic sac ruptured time');
      });

      it('stores a picked time, trailing space kept, and clears only its own error', () => {
        renderKnownWithErrors();

        act(() => membraneTime().props.onChange('07:30 '));

        expect(form.getValues('labour.membraneTime')).toBe('07:30 ');
        expect(membraneTime().props.error).toBeUndefined();
        expect(membraneDate().props.error).toBe('Select amniotic sac ruptured date');
      });
    });

    it('shows the choice error and clears it on a pick', () => {
      renderStep();
      act(() =>
        form.setError('labour.membraneChoice', {
          message: 'Select amniotic sac ruptured membrane',
        }),
      );
      expect(screen.getByText('Select amniotic sac ruptured membrane')).toBeTruthy();

      act(() => choice('Unknown').props.onPress());

      expect(screen.queryByText('Select amniotic sac ruptured membrane')).toBeNull();
    });

    it('outlines all three choices in red while the error shows', () => {
      renderStep();
      act(() =>
        form.setError('labour.membraneChoice', {
          message: 'Select amniotic sac ruptured membrane',
        }),
      );

      expect(['Known', 'Unknown', 'Intact'].map((label) => choice(label).props.error)).toEqual([
        true,
        true,
        true,
      ]);
      expect(choice('Spontaneous').props.error).toBe(false);
    });

    it('names each choice with its group for a screen reader', () => {
      renderStep();

      expect(choice('Unknown').props.accessibilityLabel).toBe('Ruptured membrane, Unknown');
    });
  });

  describe('field offsets', () => {
    it('reports each block under the paths it holds', () => {
      const offsets: PregnancyDetailsFieldOffsets = {};
      render(
        <PregnancyDetailsFieldOffsetsProvider value={createFieldOffsetRecorder(offsets)}>
          <Harness labour={{ membraneChoice: 'Known' }} />
        </PregnancyDetailsFieldOffsetsProvider>,
      );
      const [activeDate, membraneDate] = screen.UNSAFE_getAllByType(PregnancyDetailsDateField);

      fireEvent(blockHolding(choice('Spontaneous')), 'layout', layout(0));
      fireEvent(blockHolding(activeDate), 'layout', layout(120));
      fireEvent(blockHolding(choice('Known')), 'layout', layout(240));
      fireEvent(blockHolding(membraneDate), 'layout', layout(360));

      expect(offsets).toEqual({
        'labour.labourOnset': 0,
        'labour.activeLabourDate': 120,
        'labour.activeLabourTime': 120,
        'labour.membraneChoice': 240,
        'labour.membraneDate': 360,
        'labour.membraneTime': 360,
      });
    });
  });
});
