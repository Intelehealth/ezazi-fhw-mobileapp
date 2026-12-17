/**
 * The legacy `risk_factors` list (arrays_ezazi.xml:6-44) minus "None" and
 * "Other High Risk Pregnancy*". Stored byte for byte: typos kept, and no
 * trailing space (the Android resource compiler trims it at build time).
 */
export const RISK_FACTORS: readonly string[] = [
  'Previous LSCS (History of Cesarean Section)',
  'Young Primigravida (Age less than 20 Years)',
  'Elderly Gravida (Age more than 35 Years)',
  'Grand Multipara (> 4 Livebirths)',
  'History of Abortions',
  'History of Stillbirth',
  'History of Neonatal Deaths',
  'History of Newborn with Congenital Defect',
  'History of Obstructed Labour',
  'History of Premature Birth',
  'History of Newborn with Low Birth Weight (< 2500 g)',
  'History of Newborn with Excess Birth Weight (> 4500 g)',
  'History of Treatment for Infertility',
  'History of Surgery on Reproductive Tract',
  'History of Spinal Deformities (Scoliosis/Kyphosis/Polio)',
  'History of Admission for High BP in the previous pregnancy',
  'History of Thalassemia',
  'Short Stature (Height < 145 cm)',
  'Pregnancy Induced Hypertension (PIH)(Hihg BP in Pregnancy)',
  'Pre-eclampsia',
  'Severe Pre-eclampsia',
  'Eclampsia (Pre-eclamsic Toxemia)',
  'Severe Anemia (Hb < 7 g/dl)',
  'Rh Negative Pregnancy',
  'Gestational Diabetes Mellitus (GDM)',
  'Hypothyroidism (Pregnancy/Systemic Disease)',
  'Syphilis',
  'Twin (Multiple) Pregnancy',
  'Placenta Previa (Low lying placenta)',
  'Intra-Uterine Growth Retardation (IUGR)',
  'HIV (AIDS) Infection',
  'Hepatitis B Infection',
  'Malpresentation',
  'Diabetes Mellitus (Systemic Disease)',
  'Asthma (Systemic Disease)',
  'Epilepsy (Seizure Disorder/Convulsions)(Systemic Disease)',
  'Tuberculosis (Systemic Disease)',
  'Hypertension (High BP) (Systemic Disease)',
  'Heart Disease (Systemic Disease)',
];

/**
 * Stored when nothing is picked (risk factors are optional). The legacy None row's
 * value (RiskFactorMultiChoiceAdapter.java:27).
 */
export const RISK_FACTOR_NONE = 'None';

/** The labels the search box leaves: trimmed, case-insensitive, in list order. */
export function filterRiskFactors(query: string): string[] {
  const needle = query.trim().toLowerCase();
  return RISK_FACTORS.filter((label) => label.toLowerCase().includes(needle));
}

/** Adds or removes one chip. A new pick goes last: the legacy joins in tap order. */
export function toggleRiskFactor(selected: readonly string[], label: string): string[] {
  return selected.includes(label)
    ? selected.filter((item) => item !== label)
    : [...selected, label];
}

/**
 * The "+ Add" box. Blank text or a repeat adds nothing; a repeat ignores spaces
 * at the ends, so "Fever " is "Fever". The text is kept untrimmed.
 */
export function addOtherRiskFactor(others: readonly string[], text: string): string[] {
  const trimmed = text.trim();
  if (trimmed === '' || others.some((other) => other.trim() === trimmed)) return [...others];
  return [...others, text];
}

/**
 * The one OBS_RISK_FACTORS value: picks in tap order, then the typed others (our
 * choice; the legacy put its text where Other was tapped), joined ", ". Nothing stores "None".
 */
export function joinRiskFactors(selected: readonly string[], others: readonly string[]): string {
  const all = [...selected, ...others];
  return all.length === 0 ? RISK_FACTOR_NONE : all.join(', ');
}
