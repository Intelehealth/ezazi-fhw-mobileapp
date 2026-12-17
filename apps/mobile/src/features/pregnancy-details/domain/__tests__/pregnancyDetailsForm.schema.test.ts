import {
  createPregnancyDetailsFormSchema,
  EMPTY_PREGNANCY_DETAILS_FORM,
  type PregnancyDetailsFormValues,
} from '../pregnancyDetailsForm.schema';
import {
  MEMBRANE_OPTION_INTACT,
  MEMBRANE_OPTION_KNOWN,
  MEMBRANE_OPTION_UNKNOWN,
  ONSET_INDUCED,
  ONSET_SPONTANEOUS,
} from '../admissionValues';

/** Key-echo: a test pins WHICH message fires, not its English text. */
const t = (key: string) => key;
const key = (name: string) => `pregnancyDetails.errors.${name}`;

/** 13 Dec 2026, 10:00 on the device clock. Every date below is relative to it. */
const NOW = new Date(2026, 11, 13, 10, 0);

/** Valid at NOW under every rule. Each test changes only what it is about. */
const VALID: PregnancyDetailsFormValues = {
  admission: {
    admissionDate: '13/12/2026',
    admissionTime: '09:00 ',
    hospitalId: 'H123',
    bedNumber: '12',
    primaryDoctorUuid: 'doctor-1',
    primaryDoctorName: 'Asha Rao',
    secondaryDoctorUuid: '',
    secondaryDoctorName: '',
  },
  obstetric: {
    lmp: '01/06/2026',
    edd: '08/03/2027',
    births: '1',
    abortions: '0',
    riskFactors: [],
    otherRiskFactors: [],
    otherRiskDraft: '',
  },
  labour: {
    labourOnset: 'Spontaneous',
    activeLabourDate: '13/12/2026',
    activeLabourTime: '08:00 ',
    membraneChoice: 'Intact',
    membraneDate: '',
    membraneTime: '',
  },
};

type Patch = { [S in keyof PregnancyDetailsFormValues]?: Partial<PregnancyDetailsFormValues[S]> };

const form = (patch: Patch = {}): PregnancyDetailsFormValues => ({
  admission: { ...VALID.admission, ...patch.admission },
  obstetric: { ...VALID.obstetric, ...patch.obstetric },
  labour: { ...VALID.labour, ...patch.labour },
});

/** Failed path → message, e.g. `{ 'admission.admissionDate': '…' }`. */
function errorsOf(values: PregnancyDetailsFormValues): Record<string, string> {
  const result = createPregnancyDetailsFormSchema(t).safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
  );
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('the form shape', () => {
  it('starts with every field empty and both risk lists empty', () => {
    expect(EMPTY_PREGNANCY_DETAILS_FORM).toEqual({
      admission: {
        admissionDate: '',
        admissionTime: '',
        hospitalId: '',
        bedNumber: '',
        primaryDoctorUuid: '',
        primaryDoctorName: '',
        secondaryDoctorUuid: '',
        secondaryDoctorName: '',
      },
      obstetric: {
        lmp: '',
        edd: '',
        births: '',
        abortions: '',
        riskFactors: [],
        otherRiskFactors: [],
        otherRiskDraft: '',
      },
      labour: {
        labourOnset: '',
        activeLabourDate: '',
        activeLabourTime: '',
        membraneChoice: '',
        membraneDate: '',
        membraneTime: '',
      },
    });
  });

  it('accepts the valid form', () => {
    expect(errorsOf(form())).toEqual({});
  });

  it('keeps all three sections in the parsed output', () => {
    expect(createPregnancyDetailsFormSchema(t).parse(form())).toEqual(VALID);
  });
});

describe('admission: required fields', () => {
  it('fails all three required fields at once on an empty section', () => {
    expect(errorsOf(form({ admission: EMPTY_PREGNANCY_DETAILS_FORM.admission }))).toEqual({
      'admission.admissionDate': key('admissionDate'),
      'admission.admissionTime': key('admissionTime'),
      'admission.primaryDoctorName': key('primaryDoctor'),
    });
  });

  it('treats a time of only spaces as blank', () => {
    const errors = errorsOf(form({ admission: { admissionTime: '   ' } }));
    expect(errors['admission.admissionTime']).toBe(key('admissionTime'));
  });

  it('leaves hospital ID, bed number and the secondary doctor optional', () => {
    const blank = {
      hospitalId: '',
      bedNumber: '',
      secondaryDoctorUuid: '',
      secondaryDoctorName: '',
    };
    expect(errorsOf(form({ admission: blank }))).toEqual({});
  });
});

describe('admission date', () => {
  it.each([
    ['after today', '14/12/2026'],
    ['that is not a real day', '31/02/2026'],
    ['in another shape', '2026-12-13'],
  ])('fails a date %s', (_label, admissionDate) => {
    const errors = errorsOf(form({ admission: { admissionDate } }));
    expect(errors['admission.admissionDate']).toBe(key('admissionDate'));
  });

  it.each(['13/12/2026', '03/12/2026'])(
    'accepts %s (today, and exactly 10 days ago)',
    (admissionDate) => {
      const errors = errorsOf(form({ admission: { admissionDate } }));
      expect(errors['admission.admissionDate']).toBeUndefined();
    },
  );

  it('fails 11 days ago with the floor text', () => {
    const errors = errorsOf(form({ admission: { admissionDate: '02/12/2026' } }));
    expect(errors['admission.admissionDate']).toBe(key('admissionDateFloor'));
  });
});

describe('admission date and time', () => {
  it('fails a time later than now, today', () => {
    const errors = errorsOf(
      form({ admission: { admissionDate: '13/12/2026', admissionTime: '10:01 ' } }),
    );
    expect(errors['admission.admissionTime']).toBe(key('admissionTime'));
  });

  it.each([
    ['the current minute', '13/12/2026', '10:00 '],
    ['a late time on an earlier day', '12/12/2026', '23:59 '],
  ])('accepts %s', (_label, admissionDate, admissionTime) => {
    const errors = errorsOf(form({ admission: { admissionDate, admissionTime } }));
    expect(errors['admission.admissionTime']).toBeUndefined();
  });

  it('skips the time check when there is no date', () => {
    const errors = errorsOf(form({ admission: { admissionDate: '', admissionTime: '23:59 ' } }));
    expect(errors['admission.admissionTime']).toBeUndefined();
  });
});

describe('LMP', () => {
  it.each([
    ['empty', '', 'lmpRequired'],
    ['after today', '14/12/2026', 'lmpFuture'],
    ['exactly 44 weeks ago, at midnight', '08/02/2026', 'lmpRange'],
  ])('fails an LMP %s', (_label, lmp, message) => {
    expect(errorsOf(form({ obstetric: { lmp } }))['obstetric.lmp']).toBe(key(message));
  });

  it.each([
    ['one day inside 44 weeks', '09/02/2026'],
    ['today', '13/12/2026'],
    ['that cannot be read (the legacy skips it)', 'not a date'],
  ])('accepts an LMP %s', (_label, lmp) => {
    expect(errorsOf(form({ obstetric: { lmp } }))['obstetric.lmp']).toBeUndefined();
  });
});

describe('births (parity)', () => {
  it.each([
    ['', 'parityRequired'],
    ['16', 'parityLimit'],
  ])('fails %p', (births, message) => {
    expect(errorsOf(form({ obstetric: { births } }))['obstetric.births']).toBe(key(message));
  });

  it.each(['15', '0'])('accepts %p', (births) => {
    expect(errorsOf(form({ obstetric: { births } }))['obstetric.births']).toBeUndefined();
  });
});

describe('abortions', () => {
  it.each([
    ['', 'abortionsRequired'],
    ['9', 'abortionsLimit'],
  ])('fails %p', (abortions, message) => {
    expect(errorsOf(form({ obstetric: { abortions } }))['obstetric.abortions']).toBe(key(message));
  });

  it('accepts 8', () => {
    expect(
      errorsOf(form({ obstetric: { abortions: '8' } }))['obstetric.abortions'],
    ).toBeUndefined();
  });

  it('fails births and abortions together', () => {
    expect(errorsOf(form({ obstetric: { births: '', abortions: '' } }))).toEqual({
      'obstetric.births': key('parityRequired'),
      'obstetric.abortions': key('abortionsRequired'),
    });
  });
});

describe('labour onset', () => {
  it('fails when none is chosen', () => {
    const errors = errorsOf(form({ labour: { labourOnset: '' } }));
    expect(errors['labour.labourOnset']).toBe(key('labourOnsetRequired'));
  });

  it.each([ONSET_SPONTANEOUS, ONSET_INDUCED])('accepts %s', (labourOnset) => {
    expect(errorsOf(form({ labour: { labourOnset } }))['labour.labourOnset']).toBeUndefined();
  });
});

describe('active labour date and time: required', () => {
  it.each(['', '14/12/2026'])('fails the date %p', (activeLabourDate) => {
    const errors = errorsOf(form({ labour: { activeLabourDate } }));
    expect(errors['labour.activeLabourDate']).toBe(key('activeLabourDate'));
  });

  it.each(['', '   '])('fails the time %p', (activeLabourTime) => {
    const errors = errorsOf(form({ labour: { activeLabourTime } }));
    expect(errors['labour.activeLabourTime']).toBe(key('activeLabourTime'));
  });
});

describe('active labour: within the last 15 hours', () => {
  it.each([
    ['one minute from now', '13/12/2026', '10:01 '],
    ['one minute over 15 hours ago', '12/12/2026', '18:59 '],
  ])('fails %s', (_label, activeLabourDate, activeLabourTime) => {
    const errors = errorsOf(form({ labour: { activeLabourDate, activeLabourTime } }));
    expect(errors['labour.activeLabourTime']).toBe(key('activeLabourWindow'));
  });

  it.each([
    ['exactly 15 hours ago', '12/12/2026', '19:00 '],
    ['the current minute', '13/12/2026', '10:00 '],
  ])('accepts %s', (_label, activeLabourDate, activeLabourTime) => {
    const errors = errorsOf(form({ labour: { activeLabourDate, activeLabourTime } }));
    expect(errors['labour.activeLabourTime']).toBeUndefined();
  });

  it('fails a future date on both the date and the window', () => {
    const errors = errorsOf(
      form({ labour: { activeLabourDate: '14/12/2026', activeLabourTime: '08:00 ' } }),
    );
    expect(errors['labour.activeLabourDate']).toBe(key('activeLabourDate'));
    expect(errors['labour.activeLabourTime']).toBe(key('activeLabourWindow'));
  });

  it('skips the window when there is no date', () => {
    const errors = errorsOf(form({ labour: { activeLabourDate: '', activeLabourTime: '08:00 ' } }));
    expect(errors['labour.activeLabourTime']).toBeUndefined();
  });
});

describe('ruptured membrane choice', () => {
  it('fails when none is chosen', () => {
    const errors = errorsOf(form({ labour: { membraneChoice: '' } }));
    expect(errors['labour.membraneChoice']).toBe(key('rupturedChoice'));
  });

  it.each([MEMBRANE_OPTION_UNKNOWN, MEMBRANE_OPTION_INTACT])(
    'accepts %s with no date or time',
    (membraneChoice) => {
      expect(errorsOf(form({ labour: { membraneChoice } }))).toEqual({});
    },
  );
});

describe('ruptured membrane: Known', () => {
  const known = (membraneDate: string, membraneTime: string) =>
    errorsOf(
      form({ labour: { membraneChoice: MEMBRANE_OPTION_KNOWN, membraneDate, membraneTime } }),
    );

  it('fails an empty date, and checks no time against it', () => {
    expect(known('', '08:00 ')).toEqual({ 'labour.membraneDate': key('rupturedDate') });
  });

  it('fails a future date on both the date and the time', () => {
    expect(known('14/12/2026', '08:00 ')).toEqual({
      'labour.membraneDate': key('rupturedDateFuture'),
      'labour.membraneTime': key('rupturedTime'),
    });
  });

  it.each([
    ['empty', ''],
    ['later than now, today', '10:01 '],
  ])('fails a time %s', (_label, membraneTime) => {
    expect(known('13/12/2026', membraneTime)).toEqual({
      'labour.membraneTime': key('rupturedTime'),
    });
  });

  it('has no floor: years ago passes', () => {
    expect(known('01/01/2020', '08:00 ')).toEqual({});
  });

  it('ignores the date and time unless Known', () => {
    const errors = errorsOf(
      form({
        labour: {
          membraneChoice: MEMBRANE_OPTION_UNKNOWN,
          membraneDate: '14/12/2026',
          membraneTime: '',
        },
      }),
    );
    expect(errors).toEqual({});
  });
});
