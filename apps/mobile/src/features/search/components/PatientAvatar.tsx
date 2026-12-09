import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { initialsOf } from '@/core/utils/initials';

/**
 * The round initials circle at the left of a patient card. The same idea as
 * PatientIdentityCard's avatar, in the list's own size and fill: letters when
 * the name gives any, the person glyph when it gives none.
 *
 * TRANSLATES NOTHING and reads nothing — the name arrives ready.
 */
const EMPTY_GLYPH_RATIO = 0.4;

export const PatientAvatar: React.FC<{ name: string }> = ({ name }) => {
  const { fs, isTablet, scale } = useResponsive();

  const size = isTablet ? scale(dimens.patientListAvatar.tablet) : dimens.patientListAvatar.phone;

  const initials = initialsOf(name);

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      {initials === '' ? (
        <AppIcon
          name="person"
          size={Math.round(size * EMPTY_GLYPH_RATIO)}
          color={colors.icon}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: fs('patientListInitials') }]}>{initials}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  circle: {
    backgroundColor: colors.patientListAvatarBg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  initials: {
    color: colors.primary,
    fontWeight: '900',
  },
});
