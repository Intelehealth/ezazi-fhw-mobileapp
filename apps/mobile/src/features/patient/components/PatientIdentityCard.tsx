import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, dimens, radii } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The patient detail screen's top card — photo, name, and the ID line.
 *
 * DRAWS WHAT IT IS GIVEN. `patientId` is always a string and the line always
 * renders: until a push returns an openmrs_id the caller passes "N/A". The
 * component neither branches nor translates, because the swap from "N/A" to a
 * real id happens while the card is on screen and a reflow under the user's
 * eyes is the thing to avoid.
 *
 * The chevron is decorative in this build. The frame draws one but there is
 * nowhere for it to go, so it is not wrapped in a touchable — a control that
 * does nothing is worse than no control.
 */
interface PatientIdentityCardProps {
  name: string;
  /** Display-ready. "N/A", or "ID-A2309" once a push has filled it. */
  patientId: string;
  /** A file uri. `null` is the empty state and draws the person glyph. */
  photoPath: string | null;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

/** The frame draws the glyph at roughly 40% of the circle, as the avatar does. */
const EMPTY_GLYPH_RATIO = 0.4;

export const PatientIdentityCard: React.FC<PatientIdentityCardProps> = ({
  name,
  patientId,
  photoPath,
  containerStyle,
}) => {
  const { fs, isTablet, scale } = useResponsive();

  const avatar = isTablet ? scale(dimens.successAvatar.tablet) : dimens.successAvatar.phone;
  const chevron = isTablet
    ? scale(dimens.successCardChevron.tablet)
    : dimens.successCardChevron.phone;

  const circle = { width: avatar, height: avatar, borderRadius: avatar / 2 };

  return (
    <View style={[styles.card, containerStyle]}>
      <View style={styles.row}>
        <View style={styles.identity}>
          <View style={[styles.avatar, circle]}>
            {photoPath ? (
              // No `?v=` cache-buster. ProfilePhotoField needs one because a
              // retake rewrites the same uri while it is mounted; this screen
              // reads a path once and never rewrites it.
              <Image source={{ uri: photoPath }} style={circle} resizeMode="cover" />
            ) : (
              <AppIcon
                name="person"
                size={Math.round(avatar * EMPTY_GLYPH_RATIO)}
                color={colors.icon}
              />
            )}
          </View>

          <View style={styles.names}>
            <Text style={[styles.name, { fontSize: fs('successPatientName') }]}>{name}</Text>
            <Text style={[styles.patientId, { fontSize: fs('label') }]}>{patientId}</Text>
          </View>
        </View>

        <View style={styles.chevron}>
          <AppIcon name="chevronDown" size={chevron} color={colors.darkGray} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  // Figma 1:22972. radii.md is the frame's 8 flat — it is already a radius
  // every card in the app shares, so it is not re-derived per tier.
  //
  // The shadow is written here rather than read from a token: theme.ts has no
  // shadow tokens, and every component that needs one writes its own the same
  // way (ScreenHeader, AppDropdown).
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.md,
    paddingHorizontal: 18,
    paddingVertical: 9,
    shadowColor: colors.black,
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  // The gap is what keeps a wrapped name off the chevron. `space-between` no
  // longer does that on its own now that the identity block grows to fill.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },

  // `flex: 1` is load-bearing, and the reason is a React Native difference
  // worth knowing: flexShrink defaults to 0 here, not to 1 as on the web. So
  // without it this block refuses to give ground, and a patient whose name is
  // longer than the frame's pushes the chevron past the card's right edge —
  // the card has no `overflow: 'hidden'` to clip it. `flex: 1` sets shrink as
  // well as grow, so the name wraps instead.
  identity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },

  // overflow clips a landscape photo to the circle; the empty glyph centres.
  avatar: {
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  // And again one level down: the avatar is a fixed circle that must not be
  // squeezed, so the name's column is what absorbs the shortfall.
  names: {
    flex: 1,
    gap: 12,
  },

  name: {
    color: colors.successTextDark,
    fontWeight: '700',
  },

  // Lato 400 — the one line on this screen that is not bold.
  patientId: {
    color: colors.darkGray,
    fontWeight: '400',
  },

  // A down chevron turned to point right. Decorative, so no touchable.
  chevron: {
    transform: [{ rotate: '-90deg' }],
  },
});
