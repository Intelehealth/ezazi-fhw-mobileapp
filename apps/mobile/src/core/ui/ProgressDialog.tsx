import React from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { colors, dimens, radii, spacing } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

export interface ProgressDialogProps {
  visible: boolean;
  /** The line beside the spinner, e.g. "Syncing App..". */
  message: string;
  testID?: string;
}

/**
 * A spinner the user cannot close: the card looks like ConfirmDialog's, with a
 * spinner and one line of text and no buttons.
 */
export const ProgressDialog: React.FC<ProgressDialogProps> = ({ visible, message, testID }) => {
  const { isTablet, scale, fs } = useResponsive();
  const padding = isTablet ? scale(dimens.confirmDialogPadding) : dimens.confirmDialogPadding;

  return (
    // Back must not close it: the legacy spinner is setCancelable(false).
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={noop}>
      <View style={styles.backdrop}>
        <View
          style={[styles.card, { maxWidth: isTablet ? scale(300) : dimens.confirmDialogMaxWidth, padding }]}
          testID={testID}
        >
          <View style={styles.row}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.message, { fontSize: fs('confirmTitle') }]}
            >
              {message}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const noop = () => undefined;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.dialogOverlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  card: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  message: {
    flex: 1,
    fontWeight: '700',
    color: colors.primaryTextFigma,
  },
});
