import React from 'react';
import { Modal, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, spacing } from '@/core/config/theme';
import { AppButton } from '@/core/ui/AppButton';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The flow's two-answer dialog: discard on X or back (no title, as the legacy)
 * and the parity-vs-age warning. DiscardRegistrationDialog's look; every
 * visible string comes from the caller. Confirm is the primary button.
 */
interface PregnancyDetailsDialogProps {
  visible: boolean;
  /** Left out for the discard dialog: the legacy one has no title. */
  title?: string;
  body: string;
  confirmLabel: string;
  dismissLabel: string;
  onConfirm: () => void;
  /** The dismiss button and the X. Hardware back does nothing (the legacy's). */
  onDismiss: () => void;
}

// No Figma behind this dialog: the glyph sizes are the registration dialog's.
const GLYPH_SIZE = 24;
const GLYPH_CIRCLE = 44;
const GLYPH_HALO = 8;

export const PregnancyDetailsDialog: React.FC<PregnancyDetailsDialogProps> = ({
  visible,
  title,
  body,
  confirmLabel,
  dismissLabel,
  onConfirm,
  onDismiss,
}) => {
  const { t } = useTranslation();
  const { fs, cornerRadius } = useResponsive();

  // Back is ignored, as in the legacy (BaseDialogFragment.java:76-77):
  // only the two answers and the X close this dialog.
  const ignoreBack = () => undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={ignoreBack}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderRadius: cornerRadius }]}>
          <View style={styles.topRow}>
            <View style={styles.glyphHalo}>
              <AppIcon name="warning" size={GLYPH_SIZE} color={colors.warning} />
            </View>

            <TouchableOpacity
              onPress={onDismiss}
              accessibilityRole="button"
              accessibilityLabel={t('common.a11y.close')}
              hitSlop={spacing.sm}
            >
              <AppIcon name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {title !== undefined && (
            <Text accessibilityRole="header" style={[styles.title, { fontSize: fs('heading') }]}>
              {title}
            </Text>
          )}
          <Text
            style={[
              styles.body,
              { fontSize: fs('instruction') },
              title === undefined && styles.bodyNoTitle,
            ]}
          >
            {body}
          </Text>

          <View style={styles.footer}>
            <View style={styles.footerBtn}>
              <AppButton label={dismissLabel} onPress={onDismiss} variant="outline" />
            </View>
            <View style={styles.footerBtn}>
              <AppButton label={confirmLabel} onPress={onConfirm} />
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

  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },

  // A thick border, not a second circle: the ring stays concentric.
  glyphHalo: {
    width: GLYPH_CIRCLE,
    height: GLYPH_CIRCLE,
    borderRadius: GLYPH_CIRCLE / 2,
    backgroundColor: colors.warningTint,
    borderWidth: GLYPH_HALO,
    borderColor: colors.warningHalo,
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: {
    color: colors.textPrimary,
    fontWeight: '700',
    marginTop: spacing.md,
  },

  body: {
    color: colors.dialogText,
    marginTop: spacing.sm,
  },

  bodyNoTitle: {
    marginTop: spacing.md,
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
