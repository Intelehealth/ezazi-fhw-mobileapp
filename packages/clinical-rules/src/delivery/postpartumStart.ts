import { DECISION_PENDING_CLEARED, NORMAL_CARD_MARKER, PRIVACY_NOTICE_VALUE, STAGE, VISIT_RISK_AFTER_DELIVERY } from '../constants';
import { formatCardName } from '../cards/cardName';
import { assertEpochMs, formatUtcTimestamp } from '../time/utcTimestamp';

/**
 * What saving the delivery form starts: Android's Stage 3 first monitoring card (the UI's Stage 4 / postpartum;
 * `Stage3_Hour1_1`), written in the same save as the delivery obs (`DeliveryDetailsRepository` 16-44,
 * `EncounterDAO.createStage3FirstEncounter` 915). The card carries the NORMAL marker and `privacynotice_value`
 * 'true'; the visit's Decision Pending is set to 'false' and VISIT_RISK to '0'.
 * The delivery encounter's own time is the moment the form was opened (`createEncounterDto`, A 516-522), which the
 * app supplies; this card's time is the save time. The card schedule after it is not part of this phase.
 */
export interface PostpartumStart {
  readonly cardName: string;
  readonly encounterTime: string;
  readonly marker: typeof NORMAL_CARD_MARKER;
  readonly privacyNoticeValue: typeof PRIVACY_NOTICE_VALUE;
  readonly decisionPending: typeof DECISION_PENDING_CLEARED;
  readonly visitRisk: typeof VISIT_RISK_AFTER_DELIVERY;
}

export function getPostpartumStart(now: number): PostpartumStart {
  assertEpochMs(now);
  return {
    cardName: formatCardName(STAGE.STAGE4, 1, 1),
    encounterTime: formatUtcTimestamp(now),
    marker: NORMAL_CARD_MARKER,
    privacyNoticeValue: PRIVACY_NOTICE_VALUE,
    decisionPending: DECISION_PENDING_CLEARED,
    visitRisk: VISIT_RISK_AFTER_DELIVERY,
  };
}
