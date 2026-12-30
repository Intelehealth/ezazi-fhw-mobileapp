import type { FieldPath } from './paths';

/** The form screens: not clinical, so their fields are not locked by `@ezazi/services`' clinical locks. */
export const FORM_SCREENS = ['setup', 'registration', 'visitDetails'] as const;

export type FormScreenName = (typeof FORM_SCREENS)[number];

/**
 * The only form-screen fields an admin may hide: the Configurability Matrix rows marked
 * "Yes - toggle" or listing "Visibility" (Address Line 2: "number of lines shown"), except Setup LOCATION: the app
 * decides "this device has been set up" from the `locationUuid` it saves, and every sync call is keyed on it, so a
 * hidden LOCATION completes Setup, never syncs, and sends the next cold start back to Setup with no error
 * (decided 2026-12-21; the Matrix row still says toggle and must follow). Every other field
 * and every section of a form screen is always shown; `isMandatory` applies only while a field is
 * shown. The admin panel greys out the show/hide toggle for the rest; the app keeps them shown if a
 * document hides one (`normalised`, reason `notHideable`).
 */
export const HIDEABLE_FIELDS = [
  'registration.personal.middleName',
  'registration.address.addressLine2',
  'registration.address.postalCode',
  'visitDetails.admission.hospitalId',
  'visitDetails.admission.bedNumber',
] as const satisfies readonly FieldPath[];

/**
 * Fields the admin may not make optional: the Phase 1 sheet's "Locked mandatory" rows on the form
 * screens, and the Stage 3 (Delivery Details) fields the Android form requires (Android
 * `WomenDeliveryDetailsActivity`; `@ezazi/clinical-rules` `DELIVERY_FIELDS`, whose `required` is not
 * `optional`; a services test keeps the two lists equal). A "when shown" or "live birth" field is
 * listed too: mandatory applies only while it is shown. The two fields Android leaves optional,
 * `placentaCordAbnormality` and `typeOfStillbirth`, are not listed. Other clinical screens are locked
 * whole by `@ezazi/services` (no hiding, no disabled option). Ruptured membranes date and time are
 * left out until the sheet settles whether they may be optional.
 */
export const LOCKED_MANDATORY_FIELDS = [
  // Setup LOCATION: always shown (see HIDEABLE_FIELDS) and always required, for the same reason: an optional LOCATION
  // left blank completes Setup without a locationUuid, so nothing syncs and the next cold start returns to Setup
  // (decided 2026-12-23).
  'setup.location',
  'registration.personal.firstName',
  'registration.personal.gender',
  'visitDetails.admission.admissionDate',
  'visitDetails.admission.admissionTime',
  'visitDetails.obstetricHistory.totalBirth',
  'visitDetails.obstetricHistory.totalAbortion',
  'visitDetails.obstetricHistory.gravida',
  'visitDetails.labourDetails.labourOnset',
  'visitDetails.obstetricHistory.lmp',
  'visitDetails.labourDetails.activeLabourDate',
  'visitDetails.labourDetails.activeLabourTime',
  'stage3.deliveryDetails.deliveryDate',
  'stage3.deliveryDetails.deliveryTime',
  'stage3.deliveryDetails.modeOfDelivery',
  'stage3.deliveryDetails.modeOfDeliveryOther',
  'stage3.deliveryDetails.perinealTear',
  'stage3.deliveryDetails.perinealTearDegree',
  'stage3.placentaAndMembranes.placentaStatus',
  'stage3.placentaAndMembranes.placentaDeliveryDate',
  'stage3.placentaAndMembranes.placentaDeliveryTime',
  'stage3.placentaAndMembranes.placentaCordAbnormalityDetails',
  'stage3.placentaAndMembranes.amtslMedications',
  'stage3.placentaAndMembranes.amtslMedicationsOther',
  'stage3.newbornDetails.typeOfBirth',
  'stage3.newbornDetails.sex',
  'stage3.newbornDetails.apgar1',
  'stage3.newbornDetails.apgar5',
  'stage3.newbornDetails.resuscitation',
  'stage3.newbornDetails.birthWeight',
  'stage3.newbornDetails.skinToSkinContact',
  'stage3.newbornDetails.breastfedWithin1Hour',
  'stage3.newbornDetails.gestation',
  'stage3.newbornDetails.congenitalAnomalies',
  'stage3.newbornDetails.congenitalAnomalyType',
  'stage3.newbornDetails.congenitalAnomalyOther',
] as const satisfies readonly FieldPath[];

const LOCKED_MANDATORY: ReadonlySet<string> = new Set(LOCKED_MANDATORY_FIELDS);
const HIDEABLE: ReadonlySet<string> = new Set(HIDEABLE_FIELDS);
const FORM: ReadonlySet<string> = new Set(FORM_SCREENS);

/** True for a screen whose fields follow `HIDEABLE_FIELDS`. */
export function isFormScreen(screen: string): boolean {
  return FORM.has(screen);
}

/**
 * May this form-screen field or section be hidden? Always false for a section and for a field not in
 * `HIDEABLE_FIELDS`. Clinical screens are not covered here (see `@ezazi/services` clinical locks).
 */
export function isHideable(path: string): boolean {
  return HIDEABLE.has(path);
}

/** Must this field stay mandatory? True only for the fields in `LOCKED_MANDATORY_FIELDS`. */
export function isLockedMandatory(path: string): boolean {
  return LOCKED_MANDATORY.has(path);
}
