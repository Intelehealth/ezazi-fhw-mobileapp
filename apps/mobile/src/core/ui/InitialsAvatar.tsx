import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text, useShrinkToFit } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { initialsOf } from '@/core/utils/initials';

/**
 * The initials box at the left of a patient or nurse card: a circle by default
 * (the Search list), a rounded square when a corner radius is given. Letters
 * when the name gives any, the person glyph when not. Translates and reads nothing.
 */
const EMPTY_GLYPH_RATIO = 0.4;
// The letters' size is capped at this share of the box, so they fit the small boxes.
const LETTER_MAX_RATIO = 0.42;

export interface InitialsAvatarProps {
  name: string;
  /** Side in dp, already worked out for phone or tablet. Left out: the Search list size. */
  size?: number;
  /** Corner radius in dp. Left out: half the size, so a circle. */
  cornerRadius?: number;
}

export const InitialsAvatar: React.FC<InitialsAvatarProps> = ({ name, size, cornerRadius }) => {
  const { fs, isTablet, scale } = useResponsive();
  const shrink = useShrinkToFit();

  const side =
    size ?? (isTablet ? scale(dimens.patientListAvatar.tablet) : dimens.patientListAvatar.phone);

  const radius = cornerRadius ?? side / 2;

  const initials = initialsOf(name);
  const letterSize = Math.min(fs('patientListInitials'), Math.round(side * LETTER_MAX_RATIO));

  return (
    <View style={[styles.box, { width: side, height: side, borderRadius: radius }]}>
      {initials === '' ? (
        <AppIcon
          name="person"
          size={Math.round(side * EMPTY_GLYPH_RATIO)}
          color={colors.icon}
        />
      ) : (
        // Two wide capitals ("MW") shrink to fit rather than spill out at a large font size.
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit={shrink}
          minimumFontScale={0.6}
          style={[styles.initials, { fontSize: letterSize }]}
        >
          {initials}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.patientListAvatarBg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  initials: {
    color: colors.primary,
    fontWeight: '900',
  },
});
