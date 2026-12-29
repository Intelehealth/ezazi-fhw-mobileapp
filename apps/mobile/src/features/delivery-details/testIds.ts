/**
 * Every QA locator (`testID`) in the delivery form, in one place (UI_CONVENTIONS section 13). A dialog's id also
 * names its parts: `<id>-close`, `<id>-cancel`, `<id>-confirm`.
 */
export const DELIVERY_TEST_IDS = {
  screen: 'delivery-screen',
  close: 'delivery-close',
  back: 'delivery-back',
  /** Next, Continue, and Save on the last tab. */
  next: 'delivery-next',
  /** An input's control, named by the package's input id: `delivery-field-<id>`. */
  field: (inputId: string) => `delivery-field-${inputId}`,
  /** The wrappers of a tab page the scroll-to-error positions are measured on: the card, its rows, a date|time row, an input's slot. */
  tabCard: 'delivery-tab-card',
  tabRows: 'delivery-tab-rows',
  tabRow: (inputId: string) => `delivery-tab-row-${inputId}`,
  fieldSlot: (inputId: string) => `delivery-field-slot-${inputId}`,
  leaveDialog: 'delivery-leave-dialog',
  saveFailedDialog: 'delivery-save-failed-dialog',
  alreadyRecordedDialog: 'delivery-already-recorded-dialog',
  /** After the save (Figma 1:8339): the success dialog and its summary card. */
  savedDialog: 'delivery-saved-dialog',
  savedSummary: 'delivery-saved-summary',
} as const;
