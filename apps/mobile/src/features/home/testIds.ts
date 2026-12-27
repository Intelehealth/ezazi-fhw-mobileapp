/**
 * Every QA locator (`testID`) on Home and its parts, in one place (UI_CONVENTIONS section 13).
 * The stat cards and patient cards get theirs from the row and the section that draw them.
 */
export const HOME_TEST_IDS = {
  screen: {
    scroll: 'home-scroll',
    greetingBlock: 'home-greeting-block',
    searchBlock: 'home-search-block',
    statsBlock: 'home-stats-block',
    addPatientBlock: 'home-add-patient-block',
    observationsBlock: 'home-observations-block',
    patientsBlock: 'home-patients-block',
    tempActions: 'home-temp-actions',
  },
  searchButton: {
    box: 'home-search',
  },
  statCardRow: {
    care: 'stat-card-care',
    pending: 'stat-card-pending',
    completed: 'stat-card-completed',
  },
  addPatientBanner: {
    banner: 'add-patient-banner',
    gradient: 'add-patient-banner-gradient',
  },
  observationsBanner: {
    banner: 'observations-banner',
    viewAlerts: 'observations-view-alerts',
  },
  patientsHeader: {
    viewAll: 'home-view-all',
  },
  patientsSection: {
    patient: (id: string) => `home-patient-${id}`,
  },
  patientCard: {
    dueNow: 'patient-card-due-now',
    dueIn: 'patient-card-due-in',
    ring: 'patient-card-ring',
  },
  exitDialog: {
    dialog: 'home-exit-dialog',
  },
} as const;
