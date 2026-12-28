/**
 * Every QA locator (`testID`) in the End Shift screens and their parts, in one place (UI_CONVENTIONS section 13).
 * A dialog takes its id from its caller; that id also names its parts: `<id>-close`, `<id>-cancel`, `<id>-confirm`.
 */
export const SHIFT_TEST_IDS = {
  endShift: {
    screen: 'end-shift-screen',
    top: 'end-shift-top',
    selectedChip: 'shift-selected-chip',
    patientList: 'shift-patient-list',
    patient: (id: string) => `shift-patient-${id}`,
  },
  transferPatients: {
    screen: 'transfer-patients-screen',
    top: 'transfer-patients-top',
    nurseList: 'shift-nurse-list',
    nurse: (id: string) => `shift-nurse-${id}`,
    confirmDialog: 'handover-confirm-dialog',
  },
  header: {
    back: 'shift-back',
    sync: 'shift-sync',
    syncIcon: 'shift-sync-icon',
  },
  searchField: {
    box: 'shift-search',
    input: 'shift-search-input',
  },
  continueBar: {
    bar: 'shift-continue-bar',
  },
  pickCheckbox: {
    checked: 'pick-checkbox-checked',
    empty: 'pick-checkbox-empty',
  },
  confirmHandover: {
    nurse: 'handover-nurse',
    patients: 'handover-patients',
    handoverPatient: (id: string) => `handover-patient-${id}`,
  },
  transferring: {
    bar: 'transfer-bar',
    fill: 'transfer-bar-fill',
  },
} as const;
