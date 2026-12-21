import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, dimens, spacing } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { CloseXIcon } from './icons/CloseXIcon';
import {
  PREGNANCY_DETAILS_STEP_COUNT,
  PregnancyDetailsStepIndicator,
  type PregnancyDetailsStepNumber,
} from './PregnancyDetailsStepIndicator';

/**
 * The frame every step sits in: title, "Step N of 4", the X, the step
 * indicator, the scrolling body and the pinned footer. RegistrationStepLayout
 * without its store, dialog or back guard: the one screen owns leaving.
 */
interface PregnancyDetailsStepLayoutProps {
  currentStep: PregnancyDetailsStepNumber;
  title: string;
  subtitle: string;
  /** The X. The screen asks before it discards anything. */
  onClose: () => void;
  /** The step's fields, inside the scroll body. */
  children: React.ReactNode;
  /** The step's buttons. The layout owns only the pinning and the inset. */
  footer: React.ReactNode;
  /** On the ScrollView, so the screen can scroll to its first error. */
  scrollRef?: React.RefObject<ScrollView | null>;
}

export const PregnancyDetailsStepLayout: React.FC<PregnancyDetailsStepLayoutProps> = ({
  currentStep,
  title,
  subtitle,
  onClose,
  children,
  footer,
  scrollRef,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();
  const { bottom: bottomInset } = useSafeAreaInsets();

  const gutter = isTablet ? scale(dimens.registrationHPad.tablet) : dimens.registrationHPad.phone;
  const sectionGap = isTablet
    ? scale(dimens.registrationSectionGap.tablet)
    : dimens.registrationSectionGap.phone;
  const footerGap = isTablet
    ? scale(dimens.registrationFooterGap.tablet)
    : dimens.registrationFooterGap.phone;
  const closeSize = isTablet
    ? scale(dimens.registrationCloseSize.tablet)
    : dimens.registrationCloseSize.phone; // Figma 45
  const subtitleGap = isTablet ? scale(6) : 6; // Figma 8
  const counterGap = isTablet ? scale(19.5) : 19.5; // Figma 26

  return (
    <View style={styles.root}>
      <View style={{ paddingHorizontal: gutter, paddingTop: sectionGap }}>
        <View style={[styles.titleRow, { gap: counterGap }]}>
          <View style={styles.titleColumn}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { fontSize: fs('registrationTitle') }]}
            >
              {title}
            </Text>
            <Text
              style={[
                styles.subtitle,
                { marginTop: subtitleGap, fontSize: fs('registrationSubtitle') },
              ]}
            >
              {subtitle}
            </Text>
          </View>

          <View style={[styles.counterRow, { gap: counterGap }]}>
            <Text style={[styles.counter, { fontSize: fs('label') }]}>
              {t('pregnancyDetails.common.stepCounter', {
                current: currentStep,
                total: PREGNANCY_DETAILS_STEP_COUNT,
              })}
            </Text>
            {/* The export carries its own padding, so it fills the whole box. The
                slop takes the tap area past Android's 48dp minimum. */}
            <TouchableOpacity
              onPress={onClose}
              hitSlop={spacing.sm}
              accessibilityRole="button"
              accessibilityLabel={t('pregnancyDetails.common.a11y.close')}
            >
              <CloseXIcon size={closeSize} color={colors.primaryTextFigma} />
            </TouchableOpacity>
          </View>
        </View>

        <PregnancyDetailsStepIndicator
          currentStep={currentStep}
          containerStyle={{ marginTop: sectionGap }}
        />
      </View>

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex1}
          contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: sectionGap }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>

        <View
          style={{
            paddingHorizontal: gutter,
            paddingTop: footerGap,
            paddingBottom: sectionGap + bottomInset,
          }}
        >
          {footer}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.white,
  },

  flex1: { flex: 1 },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  titleColumn: {
    flex: 1,
  },

  // Figma Black 32 #171334, tracking -0.68.
  title: {
    color: colors.primaryTextFigma,
    fontWeight: '900',
    letterSpacing: -0.68,
  },

  // Figma Regular 24 #7B7690.
  subtitle: {
    color: colors.registrationSubtitle,
  },

  counterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Figma Bold 18 #7B7690.
  counter: {
    color: colors.registrationSubtitle,
    fontWeight: '700',
  },
});
