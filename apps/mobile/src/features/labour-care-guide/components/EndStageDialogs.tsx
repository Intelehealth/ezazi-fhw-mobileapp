import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Modal, ScrollView, StyleSheet, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import type { HostInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import {
  OUTCOME_TEXT_MAX_LENGTH,
  STAGE1_OUTCOME,
  STAGE1_OUTCOMES,
  STAGE2_OUTCOME,
  STAGE2_OUTCOMES,
  filterFreeTextEdit,
} from '@ezazi/clinical-rules';
import type { OutcomeDetails, Stage1OutcomeId, Stage2OutcomeId } from '@ezazi/clinical-rules';

import { colors, deliveryUi, dialogCardShadow, dialogUi, dimens, fontSizes, radii, skeuomorphicShadow, spacing } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { ChoiceButton } from '@/core/ui/ChoiceButton';
import { ControlTextInput } from '@/core/ui/ControlTextInput';
import { AppIcon, LoginIcon } from '@/core/ui/icons';
import { FormField } from '@/core/ui/FormField';
import { useKeyboardHeight } from '@/core/ui/hooks/useKeyboardHeight';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { ControlSkinProvider } from '@/core/ui/controlSkin';
import { Text } from '@/core/ui/Text';

import { LABOUR_TEST_IDS } from '../testIds';

/** The shared frame of the End Stage dialogs: title, body, an inline message, then No/Cancel and Yes. */
const DialogShell: React.FC<{
  visible: boolean;
  title: string;
  /** The line under the title (Figma: 24 Regular, Secondary text). */
  supporting?: string;
  message?: string;
  cancelLabel: string;
  confirmLabel: string;
  /** `destructive`: the red Confirm of a Maternal Mortality ending (1:13856). */
  confirmVariant?: 'primary' | 'destructive';
  onCancel: () => void;
  onConfirm: () => void;
  children: React.ReactNode;
  testID: string;
}> = ({ visible, title, supporting, message, cancelLabel, confirmLabel, confirmVariant = 'primary', onCancel, onConfirm, children, testID }) => {
  const { t } = useTranslation();
  const { isTablet, fs, fromFigma, fromFigmaExact } = useResponsive();
  // A tall dialog (End Stage 2 has six choices and a comment box) must not run past the screen sideways: the card is capped
  // at the usable height and the body scrolls, while the title and the No/Yes buttons stay in view. The insets are read here,
  // outside the Modal: a Modal is its own window and reports 0 for the tablet's taskbar.
  const buttonSize = isTablet ? 'large' : 'compact'; // Figma: 80 tall, 24 SemiBold, radius 16
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // 2026-12-11 (device test, 8.7" tablet portrait): the Modal's window does not resize for the soft keyboard, so the sheet
  // lifts itself by the keyboard's height, its cap shrinks by it and the body scrolls; Cancel / Confirm stay above the keys.
  // The keyboard covers the taskbar, so its inset is left out while the keyboard is up.
  const keyboard = useKeyboardHeight(visible);
  const bottomInset = keyboard > 0 ? 0 : insets.bottom;
  // Tablet: Figma draws a full-width bottom sheet (1:13856: 800 wide, flush with the screen's bottom, radius 16 on top, no
  // handle). It grows with its content up to the window below the status bar; its bottom padding adds the taskbar inset, so
  // Cancel / Confirm clear it. Phone: the centred card.
  const maxCardHeight =
    (isTablet ? height - insets.top - spacing.lg : height - insets.top - bottomInset - spacing.lg * 2) - keyboard;
  // The focused box is scrolled into view once the keyboard is up (the body may now be shorter than the box's place).
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  useEffect(() => {
    if (keyboard === 0) return;
    // RN types say the focused input is always there; it is null when nothing has focus.
    const focused: HostInstance | null = TextInput.State.currentlyFocusedInput?.() ?? null;
    const content = contentRef.current;
    if (!focused?.measureLayout || !content) return;
    focused.measureLayout(
      content,
      (_x, y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.lg), animated: true }),
      () => undefined,
    );
  }, [keyboard]);
  // The ✕'s target: Figma's 44 box on the tablet; on the phone the 20 glyph plus slop, at least 48 (UI_CONVENTIONS §11).
  const closeSlop = isTablet ? CLOSE_SLOP : Math.max(CLOSE_SLOP, Math.ceil((dimens.minTouchTarget - dimens.dialogCloseIcon) / 2));
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={[styles.backdrop, isTablet && styles.backdropSheet, keyboard > 0 && { paddingBottom: keyboard }]}>
        <View
          style={[
            styles.card,
            { maxHeight: maxCardHeight },
            !isTablet && { maxWidth: dimens.dialogMaxWidth },
            // Figma 1:13619 / 1:11811: sheet radius 16 on top, 24 each side, 24 between the parts, the shadow-xl drop shadow.
            isTablet && {
              borderTopLeftRadius: fromFigma(dialogUi.cardRadius),
              borderTopRightRadius: fromFigma(dialogUi.cardRadius),
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
              paddingHorizontal: fromFigma(dialogUi.padX),
              paddingTop: fromFigma(dialogUi.headerTop),
              paddingBottom: fromFigma(dialogUi.padX) + bottomInset,
              gap: fromFigma(dialogUi.sectionGap),
              boxShadow: dialogCardShadow,
            },
          ]}
          testID={testID}
        >
          {/* The ✕ and the device Back button do what Cancel does (UI_CONVENTIONS section 6). */}
          <View style={styles.header}>
            <View style={[styles.flex1, isTablet && { gap: fromFigma(dialogUi.titleGap) }]}>
            <Text
              style={[
                styles.title,
                { fontSize: fs('dialogTitle') },
                isTablet && {
                  fontFamily: deliveryUi.blackFont, // Figma: Lato Black 34, tracking -0.68, Gray/900
                  fontSize: fromFigmaExact(dialogUi.title),
                  letterSpacing: fromFigmaExact(dialogUi.titleTracking),
                  color: colors.dialogTitleFigma,
                  paddingRight: fromFigma(dialogUi.closeBox),
                },
              ]}
            >
              {title}
            </Text>
            {supporting ? (
              <Text
                style={[
                  styles.supporting,
                  isTablet && {
                    fontSize: fromFigmaExact(dialogUi.message),
                    lineHeight: fromFigmaExact(dialogUi.messageLine),
                  },
                ]}
              >
                {supporting}
              </Text>
            ) : null}
            </View>
            <TouchableOpacity
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel={t('dialog.a11y.close')}
              hitSlop={closeSlop}
              testID={`${testID}-close`}
              // Figma "Button close X": a 44 box with the 24 glyph, 12 from the card's top right corner.
              style={isTablet ? [styles.closeTablet, { top: fromFigma(dialogUi.closeInset) - fromFigma(dialogUi.headerTop), right: -fromFigma(dialogUi.padX) + fromFigma(dialogUi.closeInset), width: fromFigma(dialogUi.closeBox), height: fromFigma(dialogUi.closeBox) }] : undefined}
            >
              <AppIcon
                name="close"
                size={isTablet ? fromFigma(dialogUi.closeIcon) : dimens.dialogCloseIcon}
                color={colors.dialogCloseIconFigma}
              />
            </TouchableOpacity>
          </View>
          <ScrollView ref={scrollRef} style={styles.scroll} keyboardShouldPersistTaps="handled">
            <View ref={contentRef} style={[styles.scrollContent, isTablet && { gap: fromFigma(dialogUi.sectionGap) }]}>
              {/* On the tablet the text boxes draw in the Figma look of the Delivery skin (radius 16, 1.333 border, 18 text). */}
              <ControlSkinProvider value={isTablet ? 'delivery' : 'default'}>
                <View style={[styles.body, isTablet && { gap: fromFigma(dialogUi.sectionGap) }]}>{children}</View>
              </ControlSkinProvider>
              {message ? (
                <Text style={styles.message} accessibilityLiveRegion="polite">
                  {message}
                </Text>
              ) : null}
            </View>
          </ScrollView>
          <View style={[styles.actions, isTablet && { gap: fromFigma(dialogUi.buttonGap) }]}>
            <View style={styles.flex1}>
              <AppButton label={cancelLabel} onPress={onCancel} variant="secondary" size={buttonSize} figmaDialog testID={`${testID}-cancel`} />
            </View>
            <View style={styles.flex1}>
              <AppButton
                label={confirmLabel}
                onPress={onConfirm}
                size={buttonSize}
                variant={confirmVariant === 'destructive' ? 'destructive' : 'primary'}
                gradient={confirmVariant !== 'destructive'}
                figmaDialog
                testID={`${testID}-confirm`}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

/** How the choices of an End Stage dialog lie and look: the wrapping rows of the tablet frames, or the phone's column. */
function useOptionLayout() {
  const { isTablet, fromFigma } = useResponsive();
  return {
    container: [styles.options, isTablet && styles.optionsTablet, isTablet && { gap: fromFigma(dialogUi.optionGap) }],
    /**
     * `fullRow`: Maternal Mortality, one to a row. The other endings pair up as Figma draws them (1:11811): Refer 286 +
     * Self discharge 442, then C-Section 258 + Referral to HDU/ICU 470, in a 752 wide row with a 24 gap; the widths are
     * shares of that row, so they hold on the 8.7" and the 11" tablet.
     */
    option: (fullRow: boolean, danger: boolean, index = 0) => ({
      dialog: isTablet ? (danger ? ('danger' as const) : ('option' as const)) : undefined,
      // Phone (no Figma frame): at least the 48 dp touch target (UI_CONVENTIONS §11).
      style: isTablet
        ? fullRow
          ? styles.optionFullRow
          : { width: `${(PAIR_WIDTHS[index % PAIR_WIDTHS.length] / PAIR_ROW) * 100}%` as `${number}%` }
        : styles.optionPhone,
    }),
  };
}

/**
 * Figma "Text Input" of End Stage 2 (1:11870): 122 tall, the Delivery skin's 16 radius / 1.333 border / 18 text, #9B97AA
 * hint, the text 12 below the top. The explicit height wins over the multiline box's default minimum (2026-12-11 QA).
 */
function commentBox(fromFigma: (n: number) => number) {
  return { minHeight: fromFigma(dialogUi.commentHeight), paddingY: fromFigma(dialogUi.commentPadY), placeholderColor: colors.placeholder };
}

const SHADOW_XS = skeuomorphicShadow.slice(0, 1);

/** The ✕'s touch slop on each side. */
const CLOSE_SLOP = 12;

/**
 * Hands a dialog's choice on once per opening (2026-12-11 QA): a quick double tap on Yes / Confirm ran the async submit
 * twice, and Stage 3 would have opened two delivery forms. Armed again each time the dialog opens. A tap that is refused
 * (nothing chosen, a blank reason) never reaches it, so it does not use the one hand-on up.
 */
function useHandOnce(visible: boolean) {
  const handed = useRef(false);
  useEffect(() => {
    if (visible) handed.current = false;
  }, [visible]);
  return useCallback((handOn: () => void) => {
    if (handed.current) return;
    handed.current = true;
    handOn();
  }, []);
}

/** Figma widths of the four paired End Stage choices, and the 752 wide row they share (see useOptionLayout). */
const PAIR_WIDTHS = [286, 442, 258, 470];
const PAIR_ROW = 752;

/**
 * The move-on card (Figma "Component 8", 1:13181 / 1:11811): bold title, description, a chevron. Picked: the pale indigo
 * fill and the primary border; not picked: white with the option border.
 */
const MoveCard: React.FC<{
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}> = ({ title, description, selected, onPress, testID }) => {
  const { isTablet, fromFigma, fromFigmaExact } = useResponsive();
  return (
    <TouchableOpacity
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${description}`}
      activeOpacity={0.7}
      onPress={onPress}
      testID={testID}
      style={[
        styles.moveCard,
        {
          backgroundColor: selected ? colors.dialogOptionSelectedBg : colors.white,
          borderColor: selected ? colors.primary : colors.borderFigma,
          boxShadow: SHADOW_XS,
        },
        isTablet && {
          minHeight: fromFigma(dialogUi.moveCardHeight),
          gap: fromFigma(dialogUi.moveChevronGap),
          borderRadius: fromFigma(dialogUi.optionRadius),
          paddingHorizontal: fromFigma(dialogUi.moveCardPadX),
          paddingVertical: fromFigma(dialogUi.moveCardPadY),
        },
      ]}
    >
      <View style={[styles.flex1, isTablet && { gap: fromFigma(dialogUi.moveTextGap) }]}>
        <Text
          style={[
            styles.moveTitle,
            isTablet && { fontSize: fromFigmaExact(dialogUi.moveTitle), lineHeight: fromFigmaExact(dialogUi.moveTitleLine) },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.moveDescription,
            isTablet && { fontSize: fromFigmaExact(dialogUi.message), lineHeight: fromFigmaExact(dialogUi.moveDescLine) },
          ]}
        >
          {description}
        </Text>
      </View>
      <AppIcon name="chevronRight" size={isTablet ? fromFigma(dialogUi.moveChevron) : dimens.dialogCloseIcon} color={colors.primary} />
    </TouchableOpacity>
  );
};

/** "OTHER OUTCOMES - THESE END THE VISIT": Figma 18 Bold, tracking 0.84, Secondary text. */
const OutcomesCaption: React.FC<{ text: string }> = ({ text }) => {
  const { isTablet, fromFigmaExact } = useResponsive();
  return (
    <Text
      style={[
        styles.caption,
        isTablet && { fontSize: fromFigmaExact(dialogUi.caption), letterSpacing: fromFigmaExact(dialogUi.captionTracking) },
      ]}
    >
      {text}
    </Text>
  );
};

/** The inline "End visit for ... with outcome ...?" banner (1:13677); pink with a red badge for Maternal Mortality (1:13856). */
const EndVisitBanner: React.FC<{ patient: string; outcome: string; danger: boolean; testID: string }> = ({
  patient,
  outcome,
  danger,
  testID,
}) => {
  const { t } = useTranslation();
  const { isTablet, fromFigma, fromFigmaExact } = useResponsive();
  const badge = isTablet ? fromFigma(dialogUi.bannerBadge) : dimens.confirmDialogBadge;
  return (
    <View
      testID={testID}
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        { backgroundColor: danger ? colors.dialogMortalityBg : colors.dialogBannerBg },
        isTablet && {
          padding: fromFigma(dialogUi.bannerPad),
          gap: fromFigma(dialogUi.bannerGap),
          borderRadius: fromFigma(dialogUi.optionRadius),
        },
      ]}
    >
      <View
        style={[
          styles.bannerBadge,
          { width: badge, height: badge, borderRadius: badge / 2, backgroundColor: danger ? colors.alertFigma : colors.dialogBannerIconBg },
        ]}
      >
        <LoginIcon size={isTablet ? fromFigma(dialogUi.bannerIcon) : badge / 2} color={danger ? colors.white : colors.primary} />
      </View>
      <View style={styles.flex1}>
        <Text
          style={[
            styles.bannerTitle,
            isTablet && { fontSize: fromFigmaExact(dialogUi.bannerTitle) },
          ]}
        >
          {t('timeline.endStageFlow.figma.bannerTitle', { patient, outcome })}
        </Text>
        <Text style={[styles.bannerSub, isTablet && { fontSize: fromFigmaExact(dialogUi.bannerSub) }]}>
          {t('timeline.endStageFlow.figma.bannerSub')}
        </Text>
      </View>
    </View>
  );
};

/** The six choices of End Stage 1 other than moving on, in Android's order (Figma 1:13161). */
const STAGE1_ENDINGS = STAGE1_OUTCOMES.filter((outcome) => outcome.id !== STAGE1_OUTCOME.MOVE_TO_STAGE2);

/** What End Stage 1 holds: the one choice, or nothing yet (`null`). */
interface Stage1Form {
  choice: Stage1OutcomeId | null;
}

// Android: Yes with nothing picked says "Please select item" (SingleChoiceDialogFragment 43-48); the sheet stays open
// (ADR-0008), and the refused tap does not use up the one hand-on.
const stage1Schema = (nothing: string) =>
  z
    .object({ choice: z.enum(Object.values(STAGE1_OUTCOME) as [Stage1OutcomeId, ...Stage1OutcomeId[]]).nullable() })
    .refine((f) => f.choice !== null, { message: nothing, path: ['choice'] });

// 2026-12-14 (Android parity): nothing is picked when the sheet opens (SingleChoiceDialogFragment starts empty).
const EMPTY_STAGE1: Stage1Form = { choice: null };

/**
 * End Stage 1, in the Figma flow (1:13161 / 1:13619 / 1:13856). It opens with nothing picked and the neutral "Confirm",
 * as Android's SingleChoiceDialogFragment (2026-12-14); Confirm with nothing picked keeps the sheet open with Android's
 * "Please select item". "Move to Stage 2" turns the button into "Move to Stage 2"; another outcome (a single choice,
 * Android's order) shows the inline "End visit for <patient> with outcome ...?" banner and turns the button into
 * "Confirm & End Visit" (red for Maternal Mortality). The button hands the one choice on, as Android's Yes did; the
 * banner replaces the separate "Are you sure" question of the other endings.
 */
export const EndStage1ChoiceDialog: React.FC<{
  visible: boolean;
  /** For the banner: "End visit for <patient> ...". */
  patientName?: string;
  onCancel: () => void;
  onChoose: (outcome: Stage1OutcomeId) => void;
}> = ({ visible, patientName, onCancel, onChoose }) => {
  const { t } = useTranslation();
  const nothingSelected = t('timeline.endStageFlow.stage1NothingSelected');
  const schema = useMemo(() => stage1Schema(nothingSelected), [nothingSelected]);
  const form = useForm<Stage1Form>({ defaultValues: EMPTY_STAGE1, resolver: zodResolver(schema) });
  const choice = form.watch('choice');
  const layout = useOptionLayout();
  const moving = choice === STAGE1_OUTCOME.MOVE_TO_STAGE2;
  const mortality = choice === STAGE1_OUTCOME.MOTHER_DEATH;
  const handOnce = useHandOnce(visible);
  // Picking clears "Please select item" (a reset drops the error with the old value).
  const pick = (outcome: Stage1OutcomeId) => form.reset({ choice: outcome });
  // Every opening starts empty, however the last one ended.
  const { reset } = form;
  useEffect(() => {
    if (visible) reset(EMPTY_STAGE1);
  }, [visible, reset]);
  const close = () => {
    form.reset(EMPTY_STAGE1);
    onCancel();
  };
  // Validated against the same zod schema, but synchronously (2026-12-15 tablet run): with the async handleSubmit a
  // quick double tap reached the sheet while it was closing and the next dialog (Move to Stage 2 confirm, Refer,
  // Maternal Mortality) was opening, and Android's Modal stayed stuck on screen. A synchronous hand-on closes the
  // sheet in the same tap, as the Stage 1 sheet did before.
  const confirm = () => {
    const parsed = schema.safeParse(form.getValues());
    const picked = parsed.success ? parsed.data.choice : null;
    if (picked === null) {
      form.setError('choice', { message: nothingSelected });
      return;
    }
    handOnce(() => {
      form.reset(EMPTY_STAGE1);
      onChoose(picked);
    });
  };
  return (
    <DialogShell
      visible={visible}
      title={t('timeline.endStageFlow.figma.stage1Title')}
      supporting={t('timeline.endStageFlow.figma.stage1Supporting')}
      testID={LABOUR_TEST_IDS.endStage.stage1Dialog}
      message={form.formState.errors.choice?.message}
      cancelLabel={t('timeline.endStageFlow.cancel')}
      confirmLabel={t(
        choice === null
          ? 'timeline.endStageFlow.confirmButton'
          : moving
            ? 'timeline.endStageFlow.figma.moveToStage2'
            : 'timeline.endStageFlow.figma.confirmEndVisit',
      )}
      confirmVariant={mortality ? 'destructive' : 'primary'}
      onCancel={close}
      onConfirm={confirm}
    >
      <MoveCard
        title={t('timeline.endStageFlow.figma.moveToStage2')}
        description={t('timeline.endStageFlow.figma.moveToStage2Desc')}
        selected={moving}
        onPress={() => pick(STAGE1_OUTCOME.MOVE_TO_STAGE2)}
        testID={LABOUR_TEST_IDS.endStage.stage1Option(STAGE1_OUTCOME.MOVE_TO_STAGE2)}
      />
      <OutcomesCaption text={t('timeline.endStageFlow.figma.otherOutcomes')} />
      <View style={layout.container}>
        {STAGE1_ENDINGS.map((outcome, index) => (
          <ChoiceButton
            key={outcome.id}
            {...layout.option(outcome.id === STAGE1_OUTCOME.MOTHER_DEATH, outcome.id === STAGE1_OUTCOME.MOTHER_DEATH, index)}
            testID={LABOUR_TEST_IDS.endStage.stage1Option(outcome.id)}
            label={t(`timeline.endStageFlow.figma.option.${outcome.id}`)}
            state={{ selected: choice === outcome.id }}
            onPress={() => pick(outcome.id)}
          />
        ))}
      </View>
      {choice !== null && !moving && (
        <EndVisitBanner
          testID={LABOUR_TEST_IDS.endStage.stage1Banner}
          patient={patientName || t('timeline.endStageFlow.figma.patientFallback')}
          outcome={t(`timeline.endStageFlow.figma.option.${choice}`)}
          danger={mortality}
        />
      )}
    </DialogShell>
  );
};

/** What End Stage 2 holds: one card (or the comment box, as `OTHER`), or nothing yet (`null`), and the comment's text. */
interface Stage2Form {
  choice: Stage2OutcomeId | null;
  otherComment: string;
}

// 2026-12-12 (decision PD-2): "Other" needs a comment, as Android (CompleteVisitOnEnd2StageDialog 125-133); a comment of only
// spaces is no comment either (the blank-text rule of the Mortality reason). A comment with text is stored as typed.
// 2026-12-14 (Android parity): nothing picked at all gets the same "Please select an option" (line 133).
const stage2Schema = (nothing: string) =>
  z
    .object({
      choice: z.enum(Object.values(STAGE2_OUTCOME) as [Stage2OutcomeId, ...Stage2OutcomeId[]]).nullable(),
      otherComment: z.string(),
    })
    .refine((f) => stage2Choice(f) !== null, { message: nothing, path: ['choice'] });

// 2026-12-14 (Android parity): the sheet opens with nothing picked, as Android's checkboxes and rows start unticked.
const EMPTY_STAGE2: Stage2Form = { choice: null, otherComment: '' };

/** End Stage 2's one choice: the card, or "Other" once its comment has text (a blank comment is no choice); null for none. */
export function stage2Choice(form: Stage2Form): Stage2OutcomeId | null {
  if (form.choice !== STAGE2_OUTCOME.OTHER) return form.choice;
  return form.otherComment.trim() !== '' ? STAGE2_OUTCOME.OTHER : null;
}

/** The referral and mortality cards under "Other outcomes", in Android's order (Figma 1:11811). */
const STAGE2_ENDINGS = STAGE2_OUTCOMES.filter(
  (outcome) => outcome.id !== STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM && outcome.kind !== 'text',
);

/**
 * End Stage 2, in the Figma look (1:11811). It opens with nothing picked and the neutral "Confirm", as Android
 * (2026-12-14). "Move to Stage 3 - Delivery Details" turns the button into "Yes"; the other outcomes are single-choice
 * cards, and the "Enter Other Comment" box is the free-text "Other" (focusing it picks it; picking a card empties it, as
 * Android's rows did). Another outcome shows End Stage 1's banner and "Confirm & End Visit" (decided 2026-12-11): the
 * banner is the confirmation. Nothing picked, or a blank "Other" (empty or only spaces), keeps the dialog open with
 * "Please select an option", as Android (PD-2, 2026-12-12).
 */
export const EndStage2Dialog: React.FC<{
  visible: boolean;
  /** For the banner: "End visit for <patient> ...". */
  patientName?: string;
  onCancel: () => void;
  onChoose: (outcome: Stage2OutcomeId, otherComment: string) => void;
}> = ({ visible, patientName, onCancel, onChoose }) => {
  const { t } = useTranslation();
  const form = useForm<Stage2Form>({
    defaultValues: EMPTY_STAGE2,
    resolver: zodResolver(stage2Schema(t('timeline.endStageFlow.stage2NothingSelected'))),
  });
  const handOnce = useHandOnce(visible);
  const values = form.watch();
  const layout = useOptionLayout();
  const { isTablet, fromFigma } = useResponsive();
  const pick = (choice: Stage2OutcomeId) => form.reset({ choice, otherComment: '' });
  // Every opening starts empty, however the last one ended.
  const { reset } = form;
  useEffect(() => {
    if (visible) reset(EMPTY_STAGE2);
  }, [visible, reset]);
  const close = () => {
    form.reset(EMPTY_STAGE2);
    onCancel();
  };
  // The button follows the choice that would be handed on: nothing yet (or a blank "Other") keeps the neutral "Confirm".
  const chosen = stage2Choice(values);
  const moving = chosen === STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM;
  const mortality = values.choice === STAGE2_OUTCOME.MOTHER_DEATH;
  // The banner names the outcome: a card's label, or the comment's own words for "Other" (once it has text).
  const bannerOutcome =
    chosen === null || moving
      ? ''
      : chosen === STAGE2_OUTCOME.OTHER
        ? values.otherComment.trim()
        : t(`timeline.endStageFlow.figma.option.${chosen}`);
  const choose = form.handleSubmit((submitted) => {
    const outcome = stage2Choice(submitted);
    if (!outcome) return;
    handOnce(() => {
      form.reset(EMPTY_STAGE2);
      onChoose(outcome, submitted.otherComment);
    });
  });

  return (
    <DialogShell
      visible={visible}
      title={t('timeline.endStageFlow.figma.stage2Title')}
      supporting={t('timeline.endStageFlow.figma.stage2Supporting')}
      testID={LABOUR_TEST_IDS.endStage.stage2Dialog}
      message={form.formState.errors.choice?.message}
      cancelLabel={t('timeline.endStageFlow.cancel')}
      confirmLabel={t(
        chosen === null
          ? 'timeline.endStageFlow.confirmButton'
          : moving
            ? 'timeline.endStageFlow.yes'
            : 'timeline.endStageFlow.figma.confirmEndVisit',
      )}
      confirmVariant={mortality ? 'destructive' : 'primary'}
      onCancel={close}
      onConfirm={() => void choose()}
    >
      <MoveCard
        title={t('timeline.endStageFlow.figma.moveToStage3')}
        description={t('timeline.endStageFlow.figma.moveToStage3Desc')}
        selected={values.choice === STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM}
        onPress={() => pick(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)}
        testID={LABOUR_TEST_IDS.endStage.stage2Option(STAGE2_OUTCOME.STAGE3_EARLY_POSTPARTUM)}
      />
      <OutcomesCaption text={t('timeline.endStageFlow.figma.otherOutcomes')} />
      <View style={layout.container}>
        {STAGE2_ENDINGS.map((outcome, index) => (
          <ChoiceButton
            key={outcome.id}
            {...layout.option(outcome.id === STAGE2_OUTCOME.MOTHER_DEATH, outcome.id === STAGE2_OUTCOME.MOTHER_DEATH, index)}
            label={t(`timeline.endStageFlow.figma.option.${outcome.id}`)}
            state={{ selected: values.choice === outcome.id }}
            onPress={() => pick(outcome.id)}
            testID={LABOUR_TEST_IDS.endStage.stage2Option(outcome.id)}
          />
        ))}
      </View>
      <Controller
        control={form.control}
        name="otherComment"
        render={({ field }) => (
          <ControlTextInput
            label={t('timeline.endStageFlow.otherCommentPlaceholder')}
            value={field.value}
            placeholder={t('timeline.endStageFlow.otherCommentPlaceholder')}
            testID={LABOUR_TEST_IDS.endStage.stage2OtherComment}
            multiline
            numberOfLines={5}
            maxLength={OUTCOME_TEXT_MAX_LENGTH}
            {...(isTablet ? commentBox(fromFigma) : null)}
            onFocus={() => {
              if (values.choice !== STAGE2_OUTCOME.OTHER) form.setValue('choice', STAGE2_OUTCOME.OTHER);
            }}
            // Android's FirstLetterUpperCaseInputFilter runs on each edit: only text typed at the very start is
            // upper-cased (2026-12-14, as the capture screen since 2026-12-11).
            onChangeText={(text) => {
              field.onChange(filterFreeTextEdit(field.value, text));
              form.setValue('choice', STAGE2_OUTCOME.OTHER);
              form.clearErrors('choice');
            }}
          />
        )}
      />
      {bannerOutcome !== '' && (
        <EndVisitBanner
          testID={LABOUR_TEST_IDS.endStage.stage2Banner}
          patient={patientName || t('timeline.endStageFlow.figma.patientFallback')}
          outcome={bannerOutcome}
          danger={mortality}
        />
      )}
    </DialogShell>
  );
};

interface ReferForm {
  hospitalName: string;
  doctorName: string;
  note: string;
}

const REFER_FIELD_TEST_ID: Record<keyof ReferForm, string> = {
  hospitalName: LABOUR_TEST_IDS.endStage.referHospital,
  doctorName: LABOUR_TEST_IDS.endStage.referDoctor,
  note: LABOUR_TEST_IDS.endStage.referNote,
};

const referSchema = z.object({ hospitalName: z.string(), doctorName: z.string(), note: z.string() });

/** "Refer Section" (Android `ReferTypeHelper.referOtherHospitalDialog`): three optional fields, Cancel / Confirm (PD-4). */
export const ReferHospitalDialog: React.FC<{
  visible: boolean;
  onCancel: () => void;
  onDone: (details: OutcomeDetails) => void;
}> = ({ visible, onCancel, onDone }) => {
  const { t } = useTranslation();
  const form = useForm<ReferForm>({
    defaultValues: { hospitalName: '', doctorName: '', note: '' },
    resolver: zodResolver(referSchema),
  });
  const handOnce = useHandOnce(visible);
  const close = () => {
    form.reset();
    onCancel();
  };
  const done = form.handleSubmit((details) =>
    handOnce(() => {
      form.reset();
      onDone(details);
    }),
  );
  const field = (name: keyof ReferForm, labelKey: string, placeholderKey: string) => (
    <FormField label={t(labelKey)}>
      <Controller
        control={form.control}
        name={name}
        render={({ field: input }) => (
          <ControlTextInput
            label={t(labelKey)}
            value={input.value}
            placeholder={t(placeholderKey)}
            testID={REFER_FIELD_TEST_ID[name]}
            onChangeText={(text) => input.onChange(filterFreeTextEdit(input.value, text))}
          />
        )}
      />
    </FormField>
  );
  return (
    <DialogShell
      visible={visible}
      title={t('timeline.endStageFlow.refer.title')}
      testID={LABOUR_TEST_IDS.endStage.referDialog}
      cancelLabel={t('timeline.endStageFlow.cancel')}
      confirmLabel={t('timeline.endStageFlow.confirmButton')}
      onCancel={close}
      onConfirm={() => void done()}
    >
      {field('hospitalName', 'timeline.endStageFlow.refer.hospitalName', 'timeline.endStageFlow.refer.hospitalNamePlaceholder')}
      {field('doctorName', 'timeline.endStageFlow.refer.doctorName', 'timeline.endStageFlow.refer.doctorNamePlaceholder')}
      {field('note', 'timeline.endStageFlow.refer.note', 'timeline.endStageFlow.refer.notePlaceholder')}
    </DialogShell>
  );
};

// 2026-12-11 (decision PD-1): a reason of only spaces is no reason ("Please enter reason"); Android accepts it. A reason with
// text is stored as typed, not trimmed.
const motherDeathSchema = (required: string) =>
  z.object({
    reason: z
      .string()
      .max(OUTCOME_TEXT_MAX_LENGTH)
      .refine((reason) => reason.trim() !== '', required),
  });

/**
 * "Mother Death" (Android `VisitCompletionHelper.showMotherDeceasedDialog`): a reason is required, up to 300. Cancel and
 * the red Confirm (PD-4).
 */
export const MotherDeathDialog: React.FC<{
  visible: boolean;
  onCancel: () => void;
  onDone: (reason: string) => void;
}> = ({ visible, onCancel, onDone }) => {
  const { t } = useTranslation();
  const form = useForm<{ reason: string }>({
    defaultValues: { reason: '' },
    resolver: zodResolver(motherDeathSchema(t('timeline.endStageFlow.motherDeath.required'))),
  });
  const handOnce = useHandOnce(visible);
  const close = () => {
    form.reset();
    onCancel();
  };
  const done = form.handleSubmit(({ reason }) =>
    handOnce(() => {
      form.reset();
      onDone(reason);
    }),
  );
  const error = form.formState.errors.reason?.message;
  return (
    <DialogShell
      visible={visible}
      title={t('timeline.endStageFlow.motherDeath.title')}
      testID={LABOUR_TEST_IDS.endStage.motherDeathDialog}
      message={error}
      cancelLabel={t('timeline.endStageFlow.cancel')}
      confirmLabel={t('timeline.endStageFlow.confirmButton')}
      confirmVariant="destructive"
      onCancel={close}
      onConfirm={() => void done()}
    >
      <Controller
        control={form.control}
        name="reason"
        render={({ field }) => (
          <View style={styles.reason}>
            <ControlTextInput
              label={t('timeline.endStageFlow.motherDeath.title')}
              value={field.value}
              placeholder={t('timeline.endStageFlow.motherDeath.placeholder')}
              testID={LABOUR_TEST_IDS.endStage.motherDeathReason}
              multiline
              numberOfLines={5}
              maxLength={OUTCOME_TEXT_MAX_LENGTH}
              error={!!error}
              onChangeText={(text) => field.onChange(filterFreeTextEdit(field.value, text))}
            />
            <Text style={styles.counter}>{`${field.value.length}/${OUTCOME_TEXT_MAX_LENGTH}`}</Text>
          </View>
        )}
      />
    </DialogShell>
  );
};


const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.dialogOverlayFigma, // Figma 1:11810: black at 50 %
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  backdropSheet: {
    justifyContent: 'flex-end',
    paddingHorizontal: 0,
  },
  card: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  scroll: {
    flexShrink: 1,
  },
  scrollContent: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  title: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
  },
  body: {
    gap: spacing.sm,
  },
  options: {
    gap: spacing.sm,
  },
  message: {
    color: colors.error,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flex1: {
    flex: 1,
  },
  closeTablet: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Figma: the choices wrap in rows, each as wide as its label and the row filled; Stage 2/3 and Maternal Mortality own a row.
  optionsTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  optionGrow: {
    flexGrow: 1,
    flexBasis: 'auto',
  },
  optionFullRow: {
    flexGrow: 1,
    flexBasis: '100%',
  },
  optionPhone: {
    minHeight: dimens.minTouchTarget,
  },
  reason: {
    gap: spacing.xs,
  },
  supporting: {
    color: colors.secondaryTextFigma,
    fontSize: fontSizes.dialogSupporting.phone,
  },
  moveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  moveTitle: {
    color: colors.primary,
    fontSize: fontSizes.dialogMoveTitle.phone,
    fontWeight: '700',
  },
  moveDescription: {
    color: colors.secondaryTextFigma,
    fontSize: fontSizes.dialogMoveDescription.phone,
  },
  caption: {
    color: colors.secondaryTextFigma,
    fontSize: fontSizes.dialogCaption.phone,
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start', // Figma 1:13677: badge and text top aligned
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.lg,
  },
  bannerBadge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    color: colors.primaryTextFigma,
    fontSize: fontSizes.dialogBannerTitle.phone,
    fontWeight: '600',
  },
  bannerSub: {
    color: colors.secondaryTextFigma,
    fontSize: fontSizes.dialogBannerSub.phone,
  },
  counter: {
    alignSelf: 'flex-end',
    color: colors.textSecondary,
  },
});
