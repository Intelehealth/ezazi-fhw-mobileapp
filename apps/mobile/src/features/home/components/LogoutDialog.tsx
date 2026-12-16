import React from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The legacy logout question (HomeActivity.java:1579-1583): no title, Cancel
 * and Yes. Back cancels; a tap outside does nothing (BaseDialogFragment.java:77).
 * The card is DiscardRegistrationDialog's, without its glyph and X.
 */
interface LogoutDialogProps {
  visible: boolean;
  /** "Yes" — the only way to log out. */
  onConfirm: () => void;
  /** "Cancel" and hardware back. */
  onDismiss: () => void;
}

export const LogoutDialog: React.FC<LogoutDialogProps> = ({ visible, onConfirm, onDismiss }) => {
  const { t } = useTranslation();
  const { fs, cornerRadius } = useResponsive();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderRadius: cornerRadius }]}>
          <Text style={[styles.body, { fontSize: fs('instruction') }]}>
            {t('home.logoutConfirm')}
          </Text>
          <View style={styles.footer}>
            <View style={styles.footerBtn}>
              <AppButton label={t('common.cancel')} onPress={onDismiss} variant="outline" />
            </View>
            <View style={styles.footerBtn}>
              <AppButton label={t('home.yes')} onPress={onConfirm} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.dialogOverlay,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.white,
    padding: spacing.lg,
    elevation: 8,
    ...Platform.select({
      ios: {
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
    }),
  },
  body: {
    color: colors.dialogText,
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  footerBtn: {
    flex: 1,
  },
});
