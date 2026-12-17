import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PregnancyDetailsFormValues } from '../../domain/pregnancyDetailsForm.schema';
import { PregnancyDetailsReviewStep } from '../PregnancyDetailsReviewStep';

/** The Figma review frame's sample, self-consistent: G5, EDD = LMP + 280 days. */
const VALUES: PregnancyDetailsFormValues = {
  admission: {
    admissionDate: '24/08/2026',
    admissionTime: '14:15 ',
    hospitalId: 'H12',
    bedNumber: 'T5',
    primaryDoctorUuid: 'doctor-1',
    primaryDoctorName: 'Aditi Shekhar',
    secondaryDoctorUuid: 'doctor-2',
    secondaryDoctorName: 'Neelam Shankar',
  },
  obstetric: {
    lmp: '24/08/2026',
    edd: '31/05/2027',
    births: '2',
    abortions: '2',
    riskFactors: ['Anaemia', 'Hypertension'],
    otherRiskFactors: ['Previous C-section'],
    otherRiskDraft: '',
  },
  labour: {
    labourOnset: 'Spontaneous',
    activeLabourDate: '01/09/2026',
    activeLabourTime: '01:07 ',
    membraneChoice: 'Known',
    membraneDate: '31/08/2026',
    membraneTime: '23:40 ',
  },
};

type Patch = { [S in keyof PregnancyDetailsFormValues]?: Partial<PregnancyDetailsFormValues[S]> };

const withValues = (patch: Patch): PregnancyDetailsFormValues => ({
  admission: { ...VALUES.admission, ...patch.admission },
  obstetric: { ...VALUES.obstetric, ...patch.obstetric },
  labour: { ...VALUES.labour, ...patch.labour },
});

const onEdit = jest.fn();

beforeEach(() => onEdit.mockClear());

const renderReview = (values: PregnancyDetailsFormValues = VALUES) =>
  render(<PregnancyDetailsReviewStep values={values} onEdit={onEdit} />);

describe('PregnancyDetailsReviewStep', () => {
  describe('the Admission card', () => {
    it('shows its title and five labels', () => {
      renderReview();

      expect(screen.getByText('Admission')).toBeTruthy();
      [
        'Admission date & time',
        'Primary doctor',
        'Bed number',
        'Secondary doctor',
        'Hospital ID',
      ].forEach((label) => expect(screen.getByText(label)).toBeTruthy());
    });

    it('shows the date and time as the design does, without the stored trailing space', () => {
      renderReview();

      expect(screen.getByText('24 Aug 2026 · 14:15')).toBeTruthy();
    });

    it('shows the doctors, the bed and the hospital ID as stored', () => {
      renderReview();

      ['Aditi Shekhar', 'Neelam Shankar', 'T5', 'H12'].forEach((value) =>
        expect(screen.getByText(value)).toBeTruthy(),
      );
    });

    it('shows a blank bed number as the NA it is stored as', () => {
      renderReview(withValues({ admission: { bedNumber: '' } }));

      expect(screen.getByText('NA')).toBeTruthy();
    });

    it('shows Not Applicable when no secondary doctor was picked', () => {
      renderReview(withValues({ admission: { secondaryDoctorUuid: '', secondaryDoctorName: '' } }));

      expect(screen.getByText('Not Applicable')).toBeTruthy();
    });

    it('shows Not Applicable when Not Applicable was picked', () => {
      renderReview(
        withValues({
          admission: { secondaryDoctorUuid: 'NA', secondaryDoctorName: 'Not Applicable' },
        }),
      );

      expect(screen.getByText('Not Applicable')).toBeTruthy();
    });
  });

  describe('the Obstetric history card', () => {
    it('shows its title and the two dates as the design does', () => {
      renderReview();

      expect(screen.getByText('Obstetric history')).toBeTruthy();
      expect(screen.getByText('24 Aug 2026')).toBeTruthy();
      expect(screen.getByText('31 May 2027')).toBeTruthy();
    });

    it('shows parity / abortions and the worked-out gravida', () => {
      renderReview();

      expect(screen.getByText('2 / 2')).toBeTruthy();
      expect(screen.getByText('G5')).toBeTruthy();
    });

    it('shows G1 when both counts are empty, as the gravida card does', () => {
      renderReview(withValues({ obstetric: { births: '', abortions: '' } }));

      expect(screen.getByText('G1')).toBeTruthy();
    });

    it('shows the risk factors as they will be saved, picked first, typed last', () => {
      renderReview();

      expect(screen.getByText('Anaemia, Hypertension, Previous C-section')).toBeTruthy();
    });

    it('shows None when no risk factor was picked or typed', () => {
      renderReview(withValues({ obstetric: { riskFactors: [], otherRiskFactors: [] } }));

      expect(screen.getByText('None')).toBeTruthy();
    });
  });

  describe('the Labour details card', () => {
    it('shows its title, the onset and the active labour date and time', () => {
      renderReview();

      expect(screen.getByText('Labour details')).toBeTruthy();
      expect(screen.getByText('Spontaneous')).toBeTruthy();
      expect(screen.getByText('01 Sep 2026 · 01:07')).toBeTruthy();
    });

    it('shows Induced for an induced onset', () => {
      renderReview(withValues({ labour: { labourOnset: 'Induced' } }));

      expect(screen.getByText('Induced')).toBeTruthy();
    });

    it('shows the ruptured date and time for Known', () => {
      renderReview();

      expect(screen.getByText('31 Aug 2026 · 23:40')).toBeTruthy();
    });

    it.each(['Unknown', 'Intact'])('shows %s for that choice, with no date', (choice) => {
      renderReview(
        withValues({ labour: { membraneChoice: choice, membraneDate: '', membraneTime: '' } }),
      );

      expect(screen.getByText(choice)).toBeTruthy();
      expect(screen.queryByText(/ · $/)).toBeNull();
    });
  });

  describe('collapse and Edit', () => {
    it('opens every card, and collapses and re-opens one from its title', () => {
      renderReview();

      fireEvent.press(screen.getByRole('button', { name: 'Collapse Admission' }));
      expect(screen.queryByText('Primary doctor')).toBeNull();
      expect(screen.getByText('Last menstrual period')).toBeTruthy();

      fireEvent.press(screen.getByRole('button', { name: 'Expand Admission' }));
      expect(screen.getByText('Primary doctor')).toBeTruthy();
    });

    it.each([
      ['Obstetric history', 'G5'],
      ['Labour details', '01 Sep 2026 · 01:07'],
    ])(
      'collapses and re-opens %s from its title, and leaves the other cards open',
      (title, value) => {
        renderReview();

        fireEvent.press(screen.getByRole('button', { name: `Collapse ${title}` }));
        expect(screen.queryByText(value)).toBeNull();
        expect(screen.getByText('Aditi Shekhar')).toBeTruthy();

        fireEvent.press(screen.getByRole('button', { name: `Expand ${title}` }));
        expect(screen.getByText(value)).toBeTruthy();
      },
    );

    it.each([
      ['Admission', 'admission'],
      ['Obstetric history', 'obstetric'],
      ['Labour details', 'labour'],
    ])('Edit on %s calls back with %s', (title, section) => {
      renderReview();

      fireEvent.press(screen.getByRole('button', { name: `Edit ${title}` }));

      expect(onEdit).toHaveBeenCalledTimes(1);
      expect(onEdit).toHaveBeenCalledWith(section);
    });
  });
});
