import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { NavigationAction } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PinnedConfig } from '@/core/config/published';
import { colors, deliveryUi, spacing } from '@/core/config/theme';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { ControlSkinProvider } from '@/core/ui/controlSkin';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { StageStepper, type StageStep } from '@/core/ui/StageStepper';
import { TabPager } from '@/core/ui/TabPager';
import { Text } from '@/core/ui/Text';
import { useKeyboardVisible } from '@/core/ui/hooks/useKeyboardVisible';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { logger } from '@/core/utils/logger';
import { showToast } from '@/core/utils/toast';
import type { RootStackParamList } from '@/navigation/types';

import { DeliveryActionBar } from '../components/DeliveryActionBar';
import { DeliveryHeader } from '../components/DeliveryHeader';
import { DeliveryTabPage } from '../components/DeliveryTabPage';
import { useDeliveryFormViewModel } from '../stores/useDeliveryFormViewModel';
import { useDeliveryHeaderViewModel } from '../stores/useDeliveryHeaderViewModel';
import { DELIVERY_TEST_IDS } from '../testIds';

type Props = NativeStackScreenProps<RootStackParamList, 'DeliveryDetails'>;

/**
 * Stage 3, the delivery details form (Figma "Delivery Details"; Android `WomenDeliveryDetailsActivity`). The config is
 * pinned for the whole form, so a new version never changes inputs under the nurse mid-entry.
 */
export const DeliveryDetailsScreen: React.FC<Props> = (props) => (
  <PinnedConfig>
    <DeliveryDetailsForm {...props} />
  </PinnedConfig>
);

// The strip: Stage 1 and Stage 2 are behind the nurse, Delivery Outcome is the form, Very Early PP waits for the save.
const STEP_STATES: readonly StageStep['state'][] = ['done', 'done', 'active', 'pending'];
const STEP_KEYS = ['stage1', 'stage2', 'delivery', 'earlyPostpartum'] as const;

const DeliveryDetailsForm: React.FC<Props> = ({ route, navigation }) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma, fromFigmaExact } = useResponsive();
  const { visitUuid } = route.params;
  // With the soft keyboard open, or turned sideways, the form needs the room: the bottom bar and the strip + title give
  // way (they come back with the keyboard closed / upright) so the scrolling form keeps the viewport.
  const keyboardVisible = useKeyboardVisible();
  const { width, height } = useWindowDimensions();
  const sideways = width > height;
  const compactChrome = keyboardVisible || sideways;
  const headerHidden = keyboardVisible && sideways;
  const statusBarH = useSafeAreaInsets().top;
  // Sideways with the keyboard up the viewport is about 400 px: the patient header gives way too, so the focused field and its error stay in view.
  // Figma pins the buttons to the card's bottom (they scroll with it); sideways the viewport is short, so a fixed bar stays.
  const buttonsInCard = isTablet && !sideways;
  const patient = useDeliveryHeaderViewModel(visitUuid);
  const [askToLeave, setAskToLeave] = useState(false);
  // True once the form is being left on purpose (saved, or the nurse said yes): the leave guard lets it go.
  const leaving = useRef(false);
  const pendingLeave = useRef<NavigationAction | null>(null);

  const leave = () => {
    leaving.current = true;
    if (pendingLeave.current) navigation.dispatch(pendingLeave.current);
    else navigation.goBack();
  };

  const form = useDeliveryFormViewModel({
    visitUuid,
    onSaved: () => {
      showToast(t('delivery.saved'));
      leave();
    },
    onAlreadyRecorded: leave,
  });

  // Android: toolbar Back and the system Back ask "Are you sure you want to go back?"; Yes discards and returns.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (leaving.current) return;
        event.preventDefault();
        pendingLeave.current = event.data.action;
        setAskToLeave(true);
      }),
    [navigation],
  );

  const steps: StageStep[] = STEP_KEYS.map((key, index) => ({
    key,
    label: t('timeline.stageStep', { index: index + 1, label: t(`timeline.stages.${key}`) }),
    state: STEP_STATES[index]!,
  }));

  const pad = isTablet ? fromFigma(deliveryUi.pageMargin) : spacing.lg;

  const actionBar = (placement: 'bar' | 'card') => (
    <DeliveryActionBar
      placement={placement}
      showBack={!form.isFirstTab}
      onBack={form.goBack}
      onNext={form.goNext}
      nextLabelKey={form.nextLabelKey}
      nextDisabled={form.nextDisabled}
    />
  );

  return (
    <ControlSkinProvider value="delivery">
      <KeyboardSafeView style={styles.screen}>
        <View
          style={[styles.screen, headerHidden && { paddingTop: statusBarH }]}
          testID={DELIVERY_TEST_IDS.screen}
        >
          {!headerHidden && (
            <DeliveryHeader
              patient={patient}
              onClose={() => navigation.goBack()}
              // The Timeline's shortcuts only log today: the Labour Care Guide and Postpartum Report screens are not built.
              onViewLcg={() => logger.debug('[deliveryHeader] View LCG tapped')}
              onViewPostpartumReport={() =>
                logger.debug('[deliveryHeader] Postpartum Report tapped')
              }
            >
              {!compactChrome && <StageStepper steps={steps} look="delivery" />}
            </DeliveryHeader>
          )}
          {!compactChrome && (
            <View
              style={{
                paddingHorizontal: pad,
                paddingTop: isTablet ? fromFigma(deliveryUi.headerToTitle) : spacing.md,
                paddingBottom: isTablet ? fromFigma(deliveryUi.titleToTabs) : spacing.sm,
              }}
            >
              {/* Figma: Lato Black 32, tracking -0.68 (weight reset: see DeliveryHeader). */}
              <Text
                style={[
                  styles.title,
                  { fontSize: isTablet ? fromFigma(deliveryUi.title) : fs('captureTitle') },
                  isTablet && {
                    letterSpacing: fromFigmaExact(deliveryUi.titleTracking),
                    fontFamily: deliveryUi.blackFont,
                    fontWeight: 'normal',
                  },
                ]}
              >
                {t('delivery.title')}
              </Text>
            </View>
          )}

          <TabPager
            tabs={form.tabs.map((tab) => ({
              key: tab.id,
              label: t(tab.labelKey, { defaultValue: tab.androidLabel }),
              errorCount: tab.errorCount,
            }))}
            index={form.tabIndex}
            onIndexChange={form.setTabIndex}
          >
            {form.tabs.map((tab, position) => (
              <DeliveryTabPage
                key={tab.id}
                tab={tab.id}
                form={form}
                actionBar={
                  buttonsInCard && !keyboardVisible && position === form.tabIndex
                    ? actionBar('card')
                    : undefined
                }
              />
            ))}
          </TabPager>

          {!buttonsInCard && !keyboardVisible && actionBar('bar')}

          {/* A failed save: say so and keep the form as it is (ADR-0007); Android shows a toast and stays open. */}
          <ConfirmDialog
            variant="figmaModal"
            visible={form.saveState === 'failed'}
            tone="danger"
            title={t('delivery.saveFailed.title')}
            message={t('delivery.saveFailed.message')}
            confirmLabel={t('timeline.endStageFlow.okay')}
            onConfirm={form.dismissSaveError}
            onClose={form.dismissSaveError}
            testID={DELIVERY_TEST_IDS.saveFailedDialog}
          />

          <ConfirmDialog
            variant="figmaModal"
            visible={form.alreadyRecorded}
            tone="warning"
            title={t('delivery.alreadyRecorded.title')}
            message={t('delivery.alreadyRecorded.message')}
            confirmLabel={t('timeline.endStageFlow.okay')}
            onConfirm={leave}
            hideClose
            testID={DELIVERY_TEST_IDS.alreadyRecordedDialog}
          />

          <ConfirmDialog
            variant="figmaModal"
            visible={askToLeave}
            tone="warning"
            title={t('delivery.leave.title')}
            message={t('delivery.leave.message')}
            cancelLabel={t('common.cancel')}
            confirmLabel={t('delivery.leave.yes')}
            onCancel={() => {
              pendingLeave.current = null;
              setAskToLeave(false);
            }}
            onConfirm={() => {
              setAskToLeave(false);
              leave();
            }}
            testID={DELIVERY_TEST_IDS.leaveDialog}
          />
        </View>
      </KeyboardSafeView>
    </ControlSkinProvider>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.timelineBg, // Figma 1:10963: #FCFCFC; the header block is white
  },
  title: {
    color: colors.primaryTextDarkFigma,
    fontWeight: '700',
  },
});
