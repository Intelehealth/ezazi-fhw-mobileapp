import { DELIVERY_FIELD_ID as F, type DeliveryFieldId } from '@ezazi/clinical-rules';
import type { FieldPath } from '@ezazi/schemas';

/**
 * Where each Stage 3 (Delivery Details) input sits in the published config. The input ids are
 * `@ezazi/clinical-rules`' (what the form holds and saves); the paths are the config contract's
 * (what an admin can change). One map, so a screen never retypes a path. `Record<DeliveryFieldId, …>`
 * fails to compile when the package gains an input that has no config path.
 */
export const DELIVERY_FIELD_PATH: Readonly<Record<DeliveryFieldId, FieldPath>> = {
  [F.DATE_OF_DELIVERY]: 'stage3.deliveryDetails.deliveryDate',
  [F.TIME_OF_DELIVERY]: 'stage3.deliveryDetails.deliveryTime',
  [F.MODE_OF_DELIVERY]: 'stage3.deliveryDetails.modeOfDelivery',
  [F.MODE_OF_DELIVERY_OTHER]: 'stage3.deliveryDetails.modeOfDeliveryOther',
  [F.PERINEAL_TEAR]: 'stage3.deliveryDetails.perinealTear',
  [F.PERINEAL_TEAR_DEGREE]: 'stage3.deliveryDetails.perinealTearDegree',
  [F.PLACENTA_STATUS]: 'stage3.placentaAndMembranes.placentaStatus',
  [F.PLACENTA_DATE]: 'stage3.placentaAndMembranes.placentaDeliveryDate',
  [F.PLACENTA_TIME]: 'stage3.placentaAndMembranes.placentaDeliveryTime',
  [F.PLACENTA_ABNORMALITY]: 'stage3.placentaAndMembranes.placentaCordAbnormality',
  [F.PLACENTA_ABNORMALITY_DETAILS]: 'stage3.placentaAndMembranes.placentaCordAbnormalityDetails',
  [F.AMTSL]: 'stage3.placentaAndMembranes.amtslMedications',
  [F.AMTSL_OTHER]: 'stage3.placentaAndMembranes.amtslMedicationsOther',
  [F.BIRTH_TYPE]: 'stage3.newbornDetails.typeOfBirth',
  [F.STILLBIRTH_TYPE]: 'stage3.newbornDetails.typeOfStillbirth',
  [F.SEX]: 'stage3.newbornDetails.sex',
  [F.APGAR_1_MIN]: 'stage3.newbornDetails.apgar1',
  [F.APGAR_5_MIN]: 'stage3.newbornDetails.apgar5',
  [F.RESUSCITATION]: 'stage3.newbornDetails.resuscitation',
  [F.BIRTH_WEIGHT]: 'stage3.newbornDetails.birthWeight',
  [F.SKIN_TO_SKIN]: 'stage3.newbornDetails.skinToSkinContact',
  [F.BREASTFED_FIRST_HOUR]: 'stage3.newbornDetails.breastfedWithin1Hour',
  [F.GESTATION]: 'stage3.newbornDetails.gestation',
  [F.CONGENITAL_ANOMALY]: 'stage3.newbornDetails.congenitalAnomalies',
  [F.CONGENITAL_ANOMALY_TYPES]: 'stage3.newbornDetails.congenitalAnomalyType',
  [F.CONGENITAL_ANOMALY_OTHER]: 'stage3.newbornDetails.congenitalAnomalyOther',
};
