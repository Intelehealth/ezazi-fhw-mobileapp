import {
  RISK_FACTORS,
  RISK_FACTOR_NONE,
  filterRiskFactors,
  toggleRiskFactor,
  addOtherRiskFactor,
  joinRiskFactors,
} from '../riskFactors';

describe('RISK_FACTORS', () => {
  it('holds the 39 legacy labels, first and last in place', () => {
    expect(RISK_FACTORS).toHaveLength(39);
    expect(RISK_FACTORS[0]).toBe('Previous LSCS (History of Cesarean Section)');
    expect(RISK_FACTORS[38]).toBe('Heart Disease (Systemic Disease)');
  });

  it('leaves out None and the Other label', () => {
    expect(RISK_FACTORS).not.toContain('None');
    expect(RISK_FACTORS).not.toContain('Other High Risk Pregnancy*');
  });

  it('stores no label with a space at either end', () => {
    expect(RISK_FACTORS).toContain('History of Abortions');
    RISK_FACTORS.forEach((label) => expect(label).toBe(label.trim()));
  });

  it('keeps the legacy typos and the decoded < and >', () => {
    expect(RISK_FACTORS).toContain('Pregnancy Induced Hypertension (PIH)(Hihg BP in Pregnancy)');
    expect(RISK_FACTORS).toContain('Eclampsia (Pre-eclamsic Toxemia)');
    expect(RISK_FACTORS).toContain('Grand Multipara (> 4 Livebirths)');
    expect(RISK_FACTORS).toContain('Short Stature (Height < 145 cm)');
  });

  it('has no repeats', () => {
    expect(new Set(RISK_FACTORS).size).toBe(RISK_FACTORS.length);
  });
});

describe('RISK_FACTOR_NONE', () => {
  it('is the legacy None text', () => {
    expect(RISK_FACTOR_NONE).toBe('None');
  });
});

describe('filterRiskFactors', () => {
  it('returns every label, in order, for an empty or blank query', () => {
    expect(filterRiskFactors('')).toEqual(RISK_FACTORS);
    expect(filterRiskFactors('   ')).toEqual(RISK_FACTORS);
  });

  it('ignores case and the spaces around the query', () => {
    expect(filterRiskFactors('  hiv ')).toEqual(['HIV (AIDS) Infection']);
  });

  it('matches anywhere in the label and keeps list order', () => {
    expect(filterRiskFactors('ECLAMPSIA')).toEqual([
      'Pre-eclampsia',
      'Severe Pre-eclampsia',
      'Eclampsia (Pre-eclamsic Toxemia)',
    ]);
  });

  it('returns nothing when no label matches', () => {
    expect(filterRiskFactors('xyz')).toEqual([]);
  });
});

describe('toggleRiskFactor', () => {
  it('adds a new pick at the end', () => {
    expect(toggleRiskFactor(['Syphilis'], 'Pre-eclampsia')).toEqual(['Syphilis', 'Pre-eclampsia']);
  });

  it('removes a pick and keeps the others in order', () => {
    expect(
      toggleRiskFactor(['Syphilis', 'Pre-eclampsia', 'Malpresentation'], 'Pre-eclampsia'),
    ).toEqual(['Syphilis', 'Malpresentation']);
  });

  it('puts a label picked again at the end, not back in its old place', () => {
    const off = toggleRiskFactor(['Syphilis', 'Pre-eclampsia'], 'Syphilis');
    expect(toggleRiskFactor(off, 'Syphilis')).toEqual(['Pre-eclampsia', 'Syphilis']);
  });

  it('does not change the array it is given', () => {
    const selected = Object.freeze(['Syphilis']);
    toggleRiskFactor(selected, 'Pre-eclampsia');
    expect(selected).toEqual(['Syphilis']);
  });
});

describe('addOtherRiskFactor', () => {
  it('adds the typed text at the end', () => {
    expect(addOtherRiskFactor(['Fever'], 'Anaemia')).toEqual(['Fever', 'Anaemia']);
  });

  it('ignores empty and blank text', () => {
    expect(addOtherRiskFactor(['Fever'], '')).toEqual(['Fever']);
    expect(addOtherRiskFactor(['Fever'], '   ')).toEqual(['Fever']);
  });

  it('keeps the text untrimmed, as the legacy stores it', () => {
    expect(addOtherRiskFactor([], ' Fever ')).toEqual([' Fever ']);
  });

  it('ignores an exact repeat', () => {
    expect(addOtherRiskFactor(['Fever'], 'Fever')).toEqual(['Fever']);
  });

  it('ignores a repeat that differs only by spaces at the ends', () => {
    expect(addOtherRiskFactor(['Fever'], 'Fever ')).toEqual(['Fever']);
    expect(addOtherRiskFactor([' Fever'], 'Fever')).toEqual([' Fever']);
  });

  it('does not change the array it is given', () => {
    const others = Object.freeze(['Fever']);
    addOtherRiskFactor(others, 'Anaemia');
    expect(others).toEqual(['Fever']);
  });
});

describe('joinRiskFactors', () => {
  it('stores None when nothing is picked or typed', () => {
    expect(joinRiskFactors([], [])).toBe('None');
  });

  it('joins picks with a comma and one space, in tap order', () => {
    expect(joinRiskFactors(['Syphilis', 'Pre-eclampsia'], [])).toBe('Syphilis, Pre-eclampsia');
  });

  it('puts the typed others after the picks', () => {
    expect(joinRiskFactors(['Syphilis'], ['Fever', 'Anaemia'])).toBe('Syphilis, Fever, Anaemia');
  });

  it('stores typed others alone when nothing is picked', () => {
    expect(joinRiskFactors([], ['Fever'])).toBe('Fever');
  });

  it('keeps each text as it is, spaces included', () => {
    expect(joinRiskFactors(['Syphilis'], [' Fever '])).toBe('Syphilis,  Fever ');
  });
});
