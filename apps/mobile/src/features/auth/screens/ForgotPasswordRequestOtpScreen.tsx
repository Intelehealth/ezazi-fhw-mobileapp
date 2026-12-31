import React, { useMemo, useRef, useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { RootStackParamList } from '@/navigation/types';
import { ForgotPasswordHeader } from '@/features/auth/components/ForgotPasswordHeader';
import { usePasswordResetStore } from '@/features/auth/stores/passwordReset.store';
import {
  createForgotPasswordRequestFormSchema,
  HEALTH_WORKER_ROLE,
  type ForgotPasswordRequestFormValues,
} from '@/features/auth/domain/forgotPasswordRequestForm.schema';
import { ApiErrorBanner } from '@/core/ui/ApiErrorBanner';
import { AppButton } from '@/core/ui/AppButton';
import { FormScreenLayout } from '@/core/ui/FormScreenLayout';
import { AppIcon } from '@/core/ui/icons';
import { MAX_TEXT_SCALE, Text } from '@/core/ui/Text';
import { commonStyles } from '@/core/ui/commonStyles';
import { clientConfig } from '@/core/config/clients';
import { isPhoneNumber, usePhoneRule } from '@/core/config/published';
import { colors, dimens, fontSizes, letterSpacing, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { logger } from '@/core/utils/logger';
import { getApiErrorBanner, type ErrorBanner } from '@/core/utils/apiErrorBanner';
import { AUTH_TEST_IDS } from '../testIds';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPasswordRequest'>;

export const ForgotPasswordRequestOtpScreen: React.FC<Props> = ({ navigation, route }) => {
  const { t } = useTranslation();
  const { origin } = route.params;
  const { isTablet, fs, cornerRadius, scale } = useResponsive();
  const requestOtp = usePasswordResetStore(s => s.requestOtp);

  // Window Y of the phone-number row, so ForgotPasswordHeader's shield can
  // land its bottom edge exactly on this row's top border — see the
  // shieldTop comment in ForgotPasswordHeader for why this is measured
  // rather than a tuned constant.
  const phoneRowRef = useRef<View>(null);
  const [phoneRowY, setPhoneRowY] = useState<number | null>(null);

  const [banner, setBanner] = useState<ErrorBanner | null>(null);

  const phone = usePhoneRule();
  const schema = useMemo(() => createForgotPasswordRequestFormSchema(t, phone), [t, phone]);
  const {
    control,
    handleSubmit,
    clearErrors,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordRequestFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { phoneNumber: '' },
    // Validate only on submit — re-run only clears/replaces the error for a
    // field once it's already errored, never live-validates as you type.
    reValidateMode: 'onSubmit',
  });

  const onValidSubmit = async (data: ForgotPasswordRequestFormValues) => {
    const phoneNumber = data.phoneNumber.trim();
    // Bare digits, no "+" — matches the legacy CountryCodePicker.getSelectedCountryCode()
    // value the real auth-gateway expects (confirmed via its VALIDATION_ERROR field names).
    const countryCode = phone.callingCode.replace('+', '');

    const result = await requestOtp({ phoneNumber, countryCode });

    if (!result.ok) {
      // Console-only — never shown on screen. Visible via `adb logcat` /
      // the Metro terminal even when you can't see this session's console.
      logger.debug('[ForgotPassword] requestOtp failed', result.error);
      setBanner(getApiErrorBanner(result.error, t, 'forgotPassword.request.errors'));
      return;
    }

    // Console-only. Only health-worker accounts may reset a password here:
    // the response's `roles` must include HEALTH_WORKER_ROLE, otherwise stay
    // on this screen and show the "not a health worker" banner.
    logger.debug('[ForgotPassword] requestOtp response', result.data);

    if (!result.data.roles?.includes(HEALTH_WORKER_ROLE)) {
      setBanner({
        title: t('forgotPassword.request.errors.notHealthWorker.title'),
        message: t('forgotPassword.request.errors.notHealthWorker.message'),
      });
      return;
    }

    // replace, not navigate — Request is a spent step once OTP is sent, so
    // Verify's back button should land on Setup/Login, not back on Request.
    navigation.replace('ForgotPasswordVerify', { phoneNumber, countryCode, origin });
  };

  // isSubmitting guard: onSubmitEditing (keyboard "done") bypasses AppButton's
  // disabled state, so re-entrance is blocked here too.
  const handleContinue = () => {
    if (isSubmitting) return;
    Keyboard.dismiss();
    setBanner(null);
    void handleSubmit(onValidSubmit)();
  };

  const isFormValid = isPhoneNumber(watch('phoneNumber').trim(), phone);

  return (
    <FormScreenLayout
      header={
        <ForgotPasswordHeader
          title={t('forgotPassword.request.heading')}
          subtitle={t('forgotPassword.request.instruction')}
          onBack={() => navigation.goBack()}
          backTestID={AUTH_TEST_IDS.forgotRequest.back}
          firstFieldY={phoneRowY}
        />
      }
      contentStyle={styles.content}
    >
      {/* MOBILE NUMBER — uppercase field label (Figma) */}
      <Text style={[styles.fieldLabel, { fontSize: fs('label') }]}>
        {t('forgotPassword.request.phoneLabel')}
      </Text>

      {/* ── Country picker + phone input row ── */}
      <View
        ref={phoneRowRef}
        style={styles.phoneRow}
        onLayout={() => {
          phoneRowRef.current?.measureInWindow((_x, y) => setPhoneRowY(y));
        }}
      >
        <View
          style={[
            styles.countryCard,
            { borderRadius: cornerRadius },
            isTablet && { paddingHorizontal: scale(14) },
          ]}
        >
          {/* The build's flag, only while the server's calling code is the build's own. */}
          {phone.callingCode === clientConfig.phone.dialCode && <Text style={styles.flag}>{clientConfig.phone.flag}</Text>}
          <Text style={[styles.countryCode, { fontSize: fs('input') }]}>
            {phone.callingCode}
          </Text>
          <View style={styles.countryChevron}>
            <AppIcon name="chevronDown" size={dimens.countryChevronIcon} color={colors.darkGray} />
          </View>
        </View>

        <View style={styles.flex1}>
          <View
            style={[
              styles.phoneInputWrapper,
              { borderRadius: cornerRadius },
              !!errors.phoneNumber && styles.phoneInputError,
            ]}
          >
            <Controller
              control={control}
              name="phoneNumber"
              render={({ field: { value, onChange } }) => (
                <TextInput
                  maxFontSizeMultiplier={MAX_TEXT_SCALE}
                  style={[styles.phoneInput, { fontSize: fs('input') }]}
                  placeholder={t('forgotPassword.request.phonePlaceholder')}
                  testID={AUTH_TEST_IDS.forgotRequest.phone}
                  placeholderTextColor={colors.placeholder}
                  value={value}
                  onChangeText={(text) => {
                    onChange(text.replace(/[^0-9]/g, ''));
                    if (errors.phoneNumber) clearErrors('phoneNumber');
                  }}
                  keyboardType="number-pad"
                  maxLength={phone.maxLength}
                  returnKeyType="done"
                  onSubmitEditing={handleContinue}
                />
              )}
            />
          </View>

          {!!errors.phoneNumber && (
            <Text style={[commonStyles.errorText, styles.errorText, { fontSize: fs('error') }]}>
              {errors.phoneNumber.message}
            </Text>
          )}
        </View>
      </View>

      {/* ── API error banner — network/server failures from requestOtp ── */}
      {!!banner && <ApiErrorBanner banner={banner} testID={AUTH_TEST_IDS.forgotRequest.errorBanner} />}

      <AppButton
        label={t('forgotPassword.request.submit')}
        testID={AUTH_TEST_IDS.forgotRequest.submit}
        onPress={handleContinue}
        disabled={!isFormValid || isSubmitting}
        style={styles.button}
      />
    </FormScreenLayout>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  flex1: { flex: 1 },

  content: {
    paddingTop: dimens.forgotPasswordContentTop,
  },

  fieldLabel: {
    color: colors.fieldLabel,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: letterSpacing.caps,
    marginBottom: dimens.labelGap,
  },

  phoneRow: {
    flexDirection: 'row',
    alignItems:    'stretch',
    gap:           spacing.md,
  },

  button: {
    marginTop: spacing.xxl,
  },

  countryCard: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'center',
    backgroundColor:   colors.inputBg,
    paddingHorizontal: dimens.countryCardHPad,
    height:            dimens.inputHeight,
  },

  flag: {
    fontSize:    fontSizes.countryFlag.phone,
    marginRight: spacing.xs,
  },

  countryCode: {
    color:      colors.textPrimary,
    fontWeight: '500',
  },

  countryChevron: {
    marginLeft: dimens.countryChevronGap,
  },

  phoneInputWrapper: {
    flex:              1,
    borderWidth:       1,
    borderColor:       colors.inputBorder,
    backgroundColor:   colors.white,
    minHeight:         dimens.inputHeight,
    justifyContent:    'center',
    paddingHorizontal: dimens.inputHPad,
  },

  phoneInputError: {
    borderColor: colors.error,
  },

  phoneInput: {
    color:      colors.textPrimary,
    padding:    0,
    fontFamily: 'Lato_400Regular',
  },

  errorText: {
    marginTop: spacing.xs,
  },
});
