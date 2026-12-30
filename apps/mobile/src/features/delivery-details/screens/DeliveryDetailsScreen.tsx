import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NavigationAction } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PinnedConfig } from '@/core/config/published';
import { colors, deliveryUi, spacing } from '@/core/config/theme';
import { ConfirmDialog } from '@/core/ui/ConfirmDialog';
import { ControlSkinProvider } from '@/core/ui/controlSkin';
import { KeyboardSafeView } from '@/core/ui/KeyboardSafeView';
import { TabPager } from '@/core/ui/TabPager';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { RootStackParamList } from '@/navigation/types';
import type { DeliverySummary } from '@ezazi/clinical-rules';

import { DeliveryActionBar } from '../components/DeliveryActionBar';
import { DeliverySavedDialog } from '../components/DeliverySavedDialog';
import { DeliveryTabPage } from '../components/DeliveryTabPage';
import { useDeliveryChrome } from '../components/useDeliveryChrome';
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

const DeliveryDetailsForm: React.FC<Props> = ({ route, navigation }) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma, fromFigmaExact } = useResponsive();
  const { visitUuid } = route.params;
  // Edit of the saved delivery, from the Timeline's DELIVERY RECORDED card (2026-12-29).
  const mode = route.params.mode ?? 'new';
  // With the soft keyboard open, or turned sideways, the bottom bar and the strip + title give way; sideways with the
  // keyboard up the patient app bar too (useDeliveryChrome). The app bar is the navigator's (preset `deliveryAppBar`).
  const { keyboardVisible, sideways, compactChrome, headerHidden } = useDeliveryChrome();
  const statusBarH = useSafeAreaInsets().top;
  // Figma pins the buttons to the card's bottom (they scroll with it); sideways the viewport is short, so a fixed bar stays.
  const buttonsInCard = isTablet && !sideways;
  const [askToLeave, setAskToLeave] = useState(false);
  // True once the form is being left on purpose (saved, or the nurse said yes): the leave guard lets it go.
  const leaving = useRef(false);
  const pendingLeave = useRef<NavigationAction | null>(null);

  const leave = () => {
    leaving.current = true;
    if (pendingLeave.current) navigation.dispatch(pendingLeave.current);
    else navigation.goBack();
  };

  // After a save: the success dialog with what was stored (Figma 1:8339; decided 2026-12-29, replaces Android's toast).
  const [savedSummary, setSavedSummary] = useState<DeliverySummary | null>(null);
  const patient = useDeliveryHeaderViewModel(visitUuid);
  const form = useDeliveryFormViewModel({
    visitUuid,
    mode,
    onSaved: (summary) => {
      leaving.current = true; // saved: nothing to discard any more, so no "go back?" question
      setSavedSummary(summary);
    },
    onAlreadyRecorded: leave,
  });
  // Continue to Early Postpartum, the ✕ and Back: back to the Timeline. Back to Dashboard: Home.
  const continueToTimeline = () => {
    setSavedSummary(null);
    leave();
  };
  const backToDashboard = () => {
    setSavedSummary(null);
    leaving.current = true;
    navigation.popTo('Home');
  };

  // Android: toolbar Back and the system Back ask "Are you sure you want to go back?"; Yes discards and returns.
  // Edit asks only when an answer was changed (decided 2026-12-29).
  const hasChanges = useRef(form.hasChanges);
  hasChanges.current = form.hasChanges;
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (leaving.current || !hasChanges.current) return;
        event.preventDefault();
        pendingLeave.current = event.data.action;
        setAskToLeave(true);
      }),
    [navigation],
  );

  // The navigator's app bar toggles at runtime (MOBILE_STACK §3.1); a layout effect, so it goes before the frame is drawn.
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: !headerHidden });
  }, [navigation, headerHidden]);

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

          {/* A failed save: say so and keep the form as it is (labour ADR-0007); Android shows a toast and stays open. */}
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
          {savedSummary && (
            <DeliverySavedDialog
              visible
              kind={form.isEdit ? 'updated' : 'saved'}
              patient={patient}
              summary={savedSummary}
              onContinue={continueToTimeline}
              onDashboard={backToDashboard}
            />
          )}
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
