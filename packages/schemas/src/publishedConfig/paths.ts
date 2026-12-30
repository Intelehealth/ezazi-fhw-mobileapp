import type { FieldConfig, PublishedConfig } from './schema';

/**
 * Every configurable field, as `screen.field` or `screen.section.field`. A test checks this list
 * against the bundled document, so a typo in `useField('…')` fails to compile.
 */
export const FIELD_PATHS = [
  'setup.location',
  'registration.personal.profilePhoto',
  'registration.personal.firstName',
  'registration.personal.middleName',
  'registration.personal.lastName',
  'registration.personal.gender',
  'registration.personal.dateOfBirth',
  'registration.personal.age',
  'registration.personal.mobileNumber',
  'registration.personal.alternateMobileNumber',
  'registration.address.villageTownCity',
  'registration.address.addressLine1',
  'registration.address.addressLine2',
  'registration.address.postalCode',
  'visitDetails.admission.admissionDate',
  'visitDetails.admission.admissionTime',
  'visitDetails.admission.hospitalId',
  'visitDetails.admission.bedNumber',
  'visitDetails.admission.primaryDoctor',
  'visitDetails.admission.secondaryDoctor',
  'visitDetails.obstetricHistory.totalBirth',
  'visitDetails.obstetricHistory.totalAbortion',
  'visitDetails.obstetricHistory.gravida',
  'visitDetails.obstetricHistory.lmp',
  'visitDetails.obstetricHistory.edd',
  'visitDetails.obstetricHistory.riskFactors',
  'visitDetails.obstetricHistory.riskFactorsOther',
  'visitDetails.labourDetails.labourOnset',
  'visitDetails.labourDetails.activeLabourDate',
  'visitDetails.labourDetails.activeLabourTime',
  'visitDetails.labourDetails.ruptureMembraneStatus',
  'visitDetails.labourDetails.rupturedMembranesDate',
  'visitDetails.labourDetails.rupturedMembranesTime',
  'stage1.companion',
  'stage1.painRelief',
  'stage1.oralFluid',
  'stage1.posture',
  'stage1.baselineFhr',
  'stage1.fhrDeceleration',
  'stage1.amnioticFluid',
  'stage1.fetalPosition',
  'stage1.caput',
  'stage1.moulding',
  'stage1.pulse',
  'stage1.systolicBp',
  'stage1.diastolicBp',
  'stage1.temperature',
  'stage1.urineProtein',
  'stage1.urineAcetone',
  'stage1.contractionsPer10Min',
  'stage1.contractionDuration',
  'stage1.oxytocin',
  'stage1.medicine',
  'stage1.ivFluids',
  'stage1.assessment',
  'stage1.plan',
  'stage1.supervisorDoctor',
  'stage1End.endFirstStage',
  'stage1End.endFirstStageMotherDeathReason',
  'stage2.companion',
  'stage2.painRelief',
  'stage2.oralFluid',
  'stage2.posture',
  'stage2.baselineFhr',
  'stage2.fhrDeceleration',
  'stage2.amnioticFluid',
  'stage2.fetalPosition',
  'stage2.caput',
  'stage2.moulding',
  'stage2.pulse',
  'stage2.systolicBp',
  'stage2.diastolicBp',
  'stage2.temperature',
  'stage2.urineProtein',
  'stage2.urineAcetone',
  'stage2.contractionsPer10Min',
  'stage2.contractionDuration',
  'stage2.oxytocin',
  'stage2.medicine',
  'stage2.ivFluids',
  'stage2.assessment',
  'stage2.plan',
  'stage2.supervisorDoctor',
  'stage2End.endSecondStage',
  'stage2End.endSecondStageMotherDeathReason',
  'stage2End.endSecondStageOtherReason',
  'stage3.deliveryDetails.deliveryDate',
  'stage3.deliveryDetails.deliveryTime',
  'stage3.deliveryDetails.modeOfDelivery',
  'stage3.deliveryDetails.modeOfDeliveryOther',
  'stage3.deliveryDetails.perinealTear',
  'stage3.deliveryDetails.perinealTearDegree',
  'stage3.placentaAndMembranes.placentaStatus',
  'stage3.placentaAndMembranes.placentaDeliveryDate',
  'stage3.placentaAndMembranes.placentaDeliveryTime',
  'stage3.placentaAndMembranes.placentaCordAbnormality',
  'stage3.placentaAndMembranes.placentaCordAbnormalityDetails',
  'stage3.placentaAndMembranes.amtslMedications',
  'stage3.placentaAndMembranes.amtslMedicationsOther',
  'stage3.newbornDetails.typeOfBirth',
  'stage3.newbornDetails.typeOfStillbirth',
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
  'stage4.womanMonitoring.pulse',
  'stage4.womanMonitoring.systolicBp',
  'stage4.womanMonitoring.diastolicBp',
  'stage4.womanMonitoring.temperature',
  'stage4.womanMonitoring.respiratoryRate',
  'stage4.womanMonitoring.bloodLoss',
  'stage4.womanMonitoring.uterusContracted',
  'stage4.womanMonitoring.urinePassedIn2Hours',
  'stage4.womanMonitoring.hematoma',
  'stage4.womanMonitoring.complicationSigns',
  'stage4.womanMonitoring.complicationSignsType',
  'stage4.womanMonitoring.complicationSignsOther',
  'stage4.womanMonitoring.assessment',
  'stage4.womanMonitoring.plan',
  'stage4.newbornMonitoring.grunting',
  'stage4.newbornMonitoring.chestIndrawing',
  'stage4.newbornMonitoring.fastBreathing',
  'stage4.newbornMonitoring.respiratoryRate',
  'stage4.newbornMonitoring.spo2',
  'stage4.newbornMonitoring.feetWarm',
  'stage4.newbornMonitoring.temperature',
  'stage4.newbornMonitoring.skinCyanosed',
  'stage4.newbornMonitoring.umbilicalCordOozing',
  'stage4.newbornMonitoring.sucklingFeeding',
  'stage4.newbornMonitoring.complicationSigns',
  'stage4.newbornMonitoring.complicationSignsType',
  'stage4.newbornMonitoring.complicationSignsOther',
  'stage4.newbornMonitoring.assessment',
  'stage4.newbornMonitoring.plan',
  'stage4End.motherStatus',
  'stage4End.newbornStatus',
] as const;

export type FieldPath = (typeof FIELD_PATHS)[number];

/** A field and its path, in document order. */
export interface FieldEntry {
  readonly path: string;
  readonly field: FieldConfig;
}

/** A field, then the fields nested under its options (`options[].children`), in document order. */
function withChildren(field: FieldConfig): FieldConfig[] {
  const found: FieldConfig[] = [field];
  for (const option of field.options ?? []) {
    for (const child of option.children ?? []) found.push(...withChildren(child));
  }
  return found;
}

/**
 * Every field of a document with its path: `screen.field`, or `screen.section.field` in a sectioned screen. A field
 * nested under an option has the path it would have beside its parent: nesting says when it shows, not where it is.
 */
export function listFields(document: PublishedConfig): FieldEntry[] {
  const entries: FieldEntry[] = [];
  for (const [screen, config] of Object.entries(document.screens)) {
    if ('fields' in config) {
      for (const top of config.fields) for (const field of withChildren(top)) entries.push({ path: `${screen}.${field.key}`, field });
    }
    if ('sections' in config) {
      for (const section of config.sections) {
        for (const top of section.fields) {
          for (const field of withChildren(top)) entries.push({ path: `${screen}.${section.key}.${field.key}`, field });
        }
      }
    }
  }
  return entries;
}
