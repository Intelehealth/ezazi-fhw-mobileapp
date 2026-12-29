import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Vibration, View, type LayoutChangeEvent } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { STAGE1_OUTCOME, STAGE2_OUTCOME } from '@ezazi/clinical-rules';
import type { EndStage2Details, Stage1OutcomeId, Stage2OutcomeId } from '@ezazi/clinical-rules';
import { logger } from '@/core/utils/logger';
import { colors, fontSizes, spacing } from '@/core/config/theme';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { RootStackParamList } from '@/navigation/types';
import { StageProgressBar } from '../components/StageProgressBar';
import { TimelineCheckpointCard } from '../components/TimelineCheckpointCard';
import { TimelineActionBar } from '../components/TimelineActionBar';
import { EarlyPostpartumView } from '../components/EarlyPostpartumView';
import {
  EndStage1ChoiceDialog,
  EndStage2Dialog,
  MotherDeathDialog,
  ReferHospitalDialog,
} from '../components/EndStageDialogs';
import { VisitOutcomePanel } from '../components/VisitOutcomePanel';
import { outcomeView, scrollTargetId, stageHeadings } from '../domain/timelineModel';
import { usePatientHeaderViewModel } from '../stores/usePatientHeaderViewModel';
import { useTimelineViewModel } from '../stores/useTimelineViewModel';
import { LABOUR_TEST_IDS } from '../testIds';

type Props = NativeStackScreenProps<RootStackParamList, 'Timeline'>;

const SOS_VIBRATION_MS = 1000;

type EndStageId = 'stage1' | 'stage2';

/** Where the End Stage flow is (choice with its inline banner as the confirmation → details → write). */
type EndStageStep =
  | { kind: 'none' }
  | { kind: 'choose'; stage: EndStageId }
  | { kind: 'confirmStage2' }
  | { kind: 'refer'; stage: EndStageId }
  | { kind: 'motherDeath'; stage: EndStageId };

/**
 * Labour-monitoring timeline — stage stepper, the observation checklist and the quick-action
 * bar — for one visit, from the database (useTimelineViewModel). The patient app bar comes
 * from the navigator (`patientAppBar`).
 */
export const TimelineScreen: React.FC<Props> = ({ navigation, route }) => {
  const { t } = useTranslation();
  const { isTablet, fromFigma } = useResponsive();
  const viewModel = useTimelineViewModel(route.params.visitUuid);
  const patient = usePatientHeaderViewModel(route.params.visitUuid); // the name in End Stage 1's banner
  const [sosConfirmVisible, setSosConfirmVisible] = useState(false);
  const [step, setStep] = useState<EndStageStep>({ kind: 'none' });
  const scrollRef = useRef<ScrollView>(null);
  // Opened scrolled to the due card, once (later cards do not move the list under the nurse's finger).
  const scrolledOnOpen = useRef(false);
  // 2026-12-11 QA (L-6): an End Stage write that saved nothing says so ("Not saved") instead of closing silently.
  const [endStageFailed, setEndStageFailed] = useState(false);
  // 2026-12-11 QA (L-1): one delivery form at a time, whatever hands Stage 3 on twice (Nav v7 navigate pushes).
  const openingDeliveryForm = useRef(false);
  // One delivery Edit at a time (Nav v7 navigate pushes): released when the Timeline is shown again.
  const openingDeliveryEdit = useRef(false);
  useEffect(() => navigation.addListener('focus', () => (openingDeliveryEdit.current = false)), [navigation]);
  if (!viewModel) return <View style={styles.screen} />;
  const { checkpoints, activeStage } = viewModel;
  // Delivery saved (2026-12-29): the Early Postpartum view only, as Figma 1:8567.
  const showEarlyPostpartum = Boolean(viewModel.delivery) && !viewModel.visitComplete;
  const targetId = scrolledOnOpen.current ? null : scrollTargetId(checkpoints);
  const headings = stageHeadings(checkpoints, activeStage);
  const scrollToTarget = (event: LayoutChangeEvent) => {
    if (scrolledOnOpen.current) return;
    scrolledOnOpen.current = true;
    scrollRef.current?.scrollTo({
      y: Math.max(0, event.nativeEvent.layout.y - spacing.lg),
      animated: false,
    });
  };
  const { visitUuid } = route.params;

  const confirmSos = () => {
    setSosConfirmVisible(false);
    // As Android (collectEmergencyData): only the SOS card is added; the nurse opens it from the Timeline.
    void viewModel.captureSos();
  };

  // End First / Second Stage (Android `TimelineVisitSummaryActivity` 664-694); no Stage 1/2 card: nothing.
  const endStage = () => {
    if (viewModel.endStage) setStep({ kind: 'choose', stage: viewModel.endStage });
    else logger.debug('[timeline] End stage tapped with no stage to end', activeStage);
  };

  const confirmEndStage1 = async () => {
    setStep({ kind: 'none' });
    if (!(await viewModel.startStage2())) setEndStageFailed(true);
  };

  /** Writes a completion; done (or already done elsewhere): back to Home, as Android after its sync. */
  const complete = async (stage: EndStageId, outcome: string, details: EndStage2Details) => {
    setStep({ kind: 'none' });
    const result =
      stage === 'stage1'
        ? await viewModel.endStage1(outcome as Stage1OutcomeId, details)
        : await viewModel.endStage2(outcome as Stage2OutcomeId, details);
    if (result?.kind === 'completeVisit' || result?.kind === 'alreadyCompleted')
      navigation.popTo('Home');
    else setEndStageFailed(true);
  };

  // "Confirm & End Visit" of End Stage 1 is the confirmation (its inline banner asked "End visit for ... with outcome ...?"),
  // so the referral and the other endings go straight on: the referral's details, or the write.
  const chooseStage1 = (outcome: Stage1OutcomeId) => {
    if (outcome === STAGE1_OUTCOME.MOVE_TO_STAGE2) setStep({ kind: 'confirmStage2' });
    else if (outcome === STAGE1_OUTCOME.MOTHER_DEATH)
      setStep({ kind: 'motherDeath', stage: 'stage1' });
    else if (outcome === STAGE1_OUTCOME.REFER_OTHER_HOSPITAL)
      setStep({ kind: 'refer', stage: 'stage1' });
    else void complete('stage1', outcome, { otherComment: undefined });
  };

  /**
   * "Stage-3 & Early Postpartum" (Android's "Labour completed" + Yes) opens the Women Delivery Details form
   * straight away (`showLabourBottomSheetDialog`, TimelineVisitSummaryActivity 754): no confirmation, and nothing is
   * written until the form is saved. The view model re-reads the visit first, so a stale screen, a nurse who does not
   * hold the visit, a completed visit or a delivery that was already saved opens nothing (null). The route is reached
   * by name: this feature never imports the delivery feature.
   */
  const openDeliveryForm = async () => {
    setStep({ kind: 'none' });
    if (openingDeliveryForm.current) return;
    openingDeliveryForm.current = true;
    try {
      const result = await viewModel.endStage2(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM, {});
      if (result?.kind === 'openDeliveryForm')
        navigation.navigate('DeliveryDetails', { visitUuid });
      else setEndStageFailed(true);
    } finally {
      openingDeliveryForm.current = false;
    }
  };

  const chooseStage2 = (outcome: Stage2OutcomeId, otherComment: string) => {
    if (outcome === STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM) void openDeliveryForm();
    else if (outcome === STAGE2_OUTCOME.MOTHER_DEATH)
      setStep({ kind: 'motherDeath', stage: 'stage2' });
    else if (outcome === STAGE2_OUTCOME.REFER_OTHER_HOSPITAL)
      setStep({ kind: 'refer', stage: 'stage2' });
    else void complete('stage2', outcome, { otherComment }); // the banner was the question
  };

  const view = viewModel.visitComplete ? outcomeView(viewModel.outcome) : null;

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.stageBarWrap,
          isTablet && {
            paddingHorizontal: fromFigma(40),
            paddingTop: fromFigma(26),
            paddingBottom: fromFigma(28),
          },
        ]}
      >
        <StageProgressBar activeStage={activeStage} />
      </View>

      <ScrollView
        ref={scrollRef}
        // A new list when the delivery is saved: the Early Postpartum view starts at the top, never at the old
        // offset of a long card list, where it would sit out of sight (tablet QA 2026-12-29).
        key={showEarlyPostpartum ? 'earlyPostpartum' : 'labour'}
        style={styles.flex1}
        contentContainerStyle={[
          styles.listContent,
          isTablet && {
            paddingHorizontal: fromFigma(40),
            paddingTop: fromFigma(36),
            paddingBottom: fromFigma(24),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {showEarlyPostpartum && viewModel.delivery ? (
          <EarlyPostpartumView
            summary={viewModel.delivery}
            // Only the visit holder, while the visit is open (decided 2026-12-29).
            canEdit={!viewModel.visitComplete && viewModel.isVisitHolder}
            // The delivery form opens on the saved answers (reached by name: no import of the delivery feature).
            onEdit={() => {
              if (openingDeliveryEdit.current) return;
              openingDeliveryEdit.current = true;
              navigation.navigate('DeliveryDetails', { visitUuid, mode: 'edit' });
            }}
            // The postpartum monitoring set-up is the Stage 4 task; it only logs until then.
            onSetUpMonitoring={() => logger.debug('[timeline] Set up Monitoring tapped')}
          />
        ) : (
          <>
            {checkpoints.length === 0 && (
              <Text
                style={[
                  styles.stageHeading,
                  isTablet && { fontSize: fromFigma(32), marginBottom: fromFigma(14) },
                ]}
              >
                {t('timeline.stageHeading', {
                  label: t(`timeline.stages.${activeStage}`),
                }).toUpperCase()}
              </Text>
            )}
            {checkpoints.map((checkpoint, index) => (
              <React.Fragment key={checkpoint.id}>
                {/* Figma 251:408 heading, over the first card of each stage (Android TimelineAdapter tvStage). */}
                {headings[index] && (
                  <Text
                    style={[
                      styles.stageHeading,
                      index > 0 && styles.laterStageHeading,
                      isTablet && { fontSize: fromFigma(32), marginBottom: fromFigma(14) },
                    ]}
                  >
                    {t('timeline.stageHeading', {
                      label: t(`timeline.stages.${headings[index]}`),
                    }).toUpperCase()}
                  </Text>
                )}
                <View
                  testID={LABOUR_TEST_IDS.timeline.card(checkpoint.id)}
                  onLayout={checkpoint.id === targetId ? scrollToTarget : undefined}
                >
                  <TimelineCheckpointCard
                    checkpoint={checkpoint}
                    isFirst={index === 0}
                    isLast={index === checkpoints.length - 1}
                    onOpen={() => {
                      const { encounterUuid, access } = checkpoint;
                      if (encounterUuid && access && access !== 'none') {
                        navigation.navigate('CardCapture', { visitUuid, encounterUuid, access });
                      }
                    }}
                  />
                </View>
              </React.Fragment>
            ))}
          </>
        )}
      </ScrollView>

      {/* Completed: the outcome instead of the End Stage button and the quick actions (Android setVisitOutcome). */}
      {viewModel.visitComplete ? (
        view && <VisitOutcomePanel view={view} />
      ) : (
        <TimelineActionBar
          onSos={() => {
            // Android vibrates for a second as SOS is tapped, before its question (TimelineVisitSummaryActivity 243-246).
            Vibration.vibrate(SOS_VIBRATION_MS);
            setSosConfirmVisible(true);
          }}
          sosDisabled={!viewModel.sosAvailable}
          onChat={() => logger.debug('[timeline] Chat tapped')}
          onVideoCall={() => logger.debug('[timeline] Video call tapped')}
          onRx={() => logger.debug('[timeline] Rx tapped')}
          endStageLabel={viewModel.delivery ? undefined : t(`timeline.endStage.${activeStage}`)}
          onEndStage={endStage}
          endStageDisabled={!viewModel.isVisitHolder}
        />
      )}

      <EndStage1ChoiceDialog
        visible={step.kind === 'choose' && step.stage === 'stage1'}
        patientName={patient?.name}
        onCancel={() => setStep({ kind: 'none' })}
        onChoose={chooseStage1}
      />
      <EndStage2Dialog
        visible={step.kind === 'choose' && step.stage === 'stage2'}
        patientName={patient?.name}
        onCancel={() => setStep({ kind: 'none' })}
        onChoose={chooseStage2}
      />
      <ConfirmDialog
        variant="figmaModal"
        visible={step.kind === 'confirmStage2'}
        tone="warning"
        title={t('timeline.endStage1Dialog.figmaTitle')}
        message={t('timeline.endStage1Dialog.figmaMessage')}
        cancelLabel={t('timeline.endStage1Dialog.cancel')}
        confirmLabel={t('timeline.endStage1Dialog.confirm')}
        onCancel={() => setStep({ kind: 'none' })}
        onConfirm={() => void confirmEndStage1()}
        testID={LABOUR_TEST_IDS.timeline.moveToStage2Dialog}
      />
      <ReferHospitalDialog
        visible={step.kind === 'refer'}
        onCancel={() => setStep({ kind: 'none' })}
        onDone={(details) =>
          step.kind === 'refer' &&
          void complete(step.stage, STAGE1_OUTCOME.REFER_OTHER_HOSPITAL, details)
        }
      />
      <MotherDeathDialog
        visible={step.kind === 'motherDeath'}
        onCancel={() => setStep({ kind: 'none' })}
        onDone={(reason) =>
          step.kind === 'motherDeath' &&
          void complete(step.stage, STAGE1_OUTCOME.MOTHER_DEATH, { reason })
        }
      />

      {/* Nothing was saved (storage error, or the visit changed under a stale screen): say so; the timeline stays. */}
      <ConfirmDialog
        variant="figmaModal"
        visible={endStageFailed}
        tone="danger"
        title={t('timeline.endStageFlow.saveFailed.title')}
        message={t('timeline.endStageFlow.saveFailed.message')}
        confirmLabel={t('timeline.endStageFlow.okay')}
        onConfirm={() => setEndStageFailed(false)}
        onClose={() => setEndStageFailed(false)}
        testID={LABOUR_TEST_IDS.timeline.endStageFailedDialog}
      />

      <ConfirmDialog
        variant="figmaModal"
        visible={sosConfirmVisible}
        tone="danger"
        title={t('timeline.sosDialog.title')}
        message={t('timeline.sosDialog.message')}
        cancelLabel={t('timeline.sosDialog.cancel')}
        confirmLabel={t('timeline.sosDialog.confirm')}
        onCancel={() => setSosConfirmVisible(false)}
        onConfirm={confirmSos}
        testID={LABOUR_TEST_IDS.timeline.sosDialog}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.timelineBg,
  },
  flex1: {
    flex: 1,
  },
  stageBarWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.headerDividerFigma,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  stageHeading: {
    fontSize: fontSizes.timelineStageHeading.phone,
    fontWeight: '700',
    color: colors.primaryTextDarkFigma,
    marginBottom: spacing.sm,
  },
  // A later stage's heading, set apart from the cards above it.
  laterStageHeading: {
    marginTop: spacing.lg,
  },
});
