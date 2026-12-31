import React from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { MenuRow } from '@/core/ui/MenuRow';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The menu under the app bar (Reset app, Logout, End Shift), next to BrandAppBar as every screen
 * with the bar opens it. A menu, not a dialog: nothing dimmed, no ✕, no title. It opens just under
 * `top` (the app bar's bottom edge), right aligned with the menu button. Figma 1:23792 on 1:23632.
 */

export interface MenuCardProps {
  visible: boolean;
  /** Window y, in dp, of the app bar's bottom edge. The card opens just under it. */
  top: number;
  onClose: () => void;
  onResetApp?: () => void;
  onLogout?: () => void;
  onEndShift?: () => void;
  /** Draws every row disabled (the first-sync rule). */
  disabled?: boolean;
}

export const MenuCard: React.FC<MenuCardProps> = ({
  visible,
  top,
  onClose,
  onResetApp,
  onLogout,
  onEndShift,
  disabled = false,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale, width } = useResponsive();

  // The app bar's own side padding, so the card's right edge lines up with the
  // menu button (Figma 40).
  const sidePad = isTablet ? scale(dimens.appBarHPadTablet) : dimens.appBarHPad;
  const gap = isTablet ? scale(dimens.menuCardGap.tablet) : dimens.menuCardGap.phone;
  const radius = isTablet ? scale(dimens.menuCardRadius.tablet) : dimens.menuCardRadius.phone;

  // Never wider than the window leaves room for, so a narrow phone still shows
  // both gutters.
  const cardWidth = Math.min(
    isTablet ? scale(dimens.menuCardWidth.tablet) : dimens.menuCardWidth.phone,
    width - sidePad * 2,
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* See-through: it only catches "tap outside to dismiss". Labelled, but no button role: as the
          rows' ancestor, that role would make every row match a by-role query for its name. */}
      <TouchableOpacity
        testID="menu-card-scrim"
        style={StyleSheet.absoluteFill}
        activeOpacity={1}
        onPress={onClose}
        accessibilityLabel={t('common.a11y.close')}
      >
        <TouchableWithoutFeedback>
          <View
            testID="menu-card"
            style={[
              styles.card,
              { top: top + gap, right: sidePad, width: cardWidth, borderRadius: radius },
            ]}
          >
            <MenuRow
              icon="refresh"
              title={t('resetApp.menuItem')}
              description={t('menu.resetAppDescription')}
              onPress={onResetApp}
              disabled={disabled}
              testID="menu-card-reset"
            />
            <MenuRow
              icon="login"
              title={t('menu.logoutTitle')}
              description={t('menu.logoutDescription')}
              onPress={onLogout}
              disabled={disabled}
              testID="menu-card-logout"
            />
            <MenuRow
              icon="power"
              title={t('menu.endShiftTitle')}
              description={t('menu.endShiftDescription')}
              onPress={onEndShift}
              disabled={disabled}
              danger
              testID="menu-card-end-shift"
            />
          </View>
        </TouchableWithoutFeedback>
      </TouchableOpacity>
    </Modal>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // overflow hides the End Shift tint behind the bottom corners.
  card: {
    position: 'absolute',
    backgroundColor: colors.white,
    overflow: 'hidden',
    elevation: 8,
    ...Platform.select({
      ios: {
        shadowColor: colors.black,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
    }),
  },
});
