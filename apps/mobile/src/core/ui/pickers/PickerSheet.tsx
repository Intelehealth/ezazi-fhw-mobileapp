import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, deliveryUi, radii, spacing } from '@/core/config/theme';

import { useControlSizes } from '../hooks/useControlSizes';
import { useResponsive } from '../hooks/useResponsive';
import { AppIcon } from '../icons';
import { Text } from '../Text';

interface PickerSheetProps {
  title: string;
  onClose: () => void;
  testID?: string;
  children: React.ReactNode;
}

/** The bottom sheet the date and time pickers share: a title, a close ✕, and Back closes it. */
export const PickerSheet: React.FC<PickerSheetProps> = (props) => {
  // Read the inset out here, in the app's own window: a Modal is a separate window and reports 0 for the
  // system / tablet taskbar, which left the sheet's last row and button under it (device-tested 2026-12-10).
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={props.onClose}>
      <SheetBody {...props} bottomInset={bottom} />
    </Modal>
  );
};

const SheetBody: React.FC<PickerSheetProps & { bottomInset: number }> = ({ title, onClose, testID, children, bottomInset }) => {
  const { t } = useTranslation();
  const sizes = useControlSizes();
  const { fromFigma } = useResponsive();
  // Same radius as the delivery card on the tablet (Figma 24); the sheet itself has no frame.
  const topRadius = sizes.skin === 'delivery' && sizes.isTablet ? fromFigma(deliveryUi.cardRadius) : radii.lg;

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={t('common.a11y.close')} style={styles.backdrop} onPress={onClose} />
      <View
        testID={testID}
        style={[styles.sheet, { gap: sizes.gap, paddingBottom: spacing.lg + bottomInset, borderTopLeftRadius: topRadius, borderTopRightRadius: topRadius }]}
      >
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { fontSize: sizes.text }]}>
            {title}
          </Text>
          <Pressable
            testID={testID ? `${testID}-close` : undefined}
            accessibilityRole="button"
            accessibilityLabel={t('common.a11y.close')}
            hitSlop={spacing.sm}
            onPress={onClose}
          >
            <AppIcon name="close" color={colors.primaryTextFigma} size={sizes.icon} />
          </Pressable>
        </View>
        {children}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.dialogOverlay,
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: colors.primaryTextFigma,
    fontWeight: '700',
  },
});
