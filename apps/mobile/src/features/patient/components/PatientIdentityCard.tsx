import React from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, dimens, radii } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { NO_VALUE } from './SummaryField';

/**
 * The patient detail screens' top card — photo or initials, name, and the ID
 * line. Both the registration popup and the patient profile draw this card.
 *
 * DRAWS WHAT IT IS GIVEN. `patientId` is always a string and the line always
 * renders: until a push returns an openmrs_id the caller passes "N/A". The
 * component neither branches nor translates, because the swap from "N/A" to a
 * real id happens while the card is on screen and a reflow under the user's
 * eyes is the thing to avoid.
 *
 * THE NAME IS THE ROW'S, STRAIGHT THROUGH. `name` is `string | undefined` and
 * the card draws NO_VALUE itself when it has none — the same mark SummaryField
 * draws — so neither screen carries a helper just to feed this prop.
 *
 * THERE IS NO CHEVRON, and one is not to be added back. This card carried one
 * until 2026-12-06. It came from a layer in the Figma frame literally named
 * `chevron-down` (node 1:22999) which is an EMPTY frame — named, not hidden,
 * and drawing nothing. The spec read the name, called it a glyph, and the card
 * shipped an arrow no design has ever shown. The patient profile frame has no
 * such layer at all. If a future screen wants the card to open something, that
 * is a new affordance to design, not this one to restore.
 */
interface PatientIdentityCardProps {
  /** The row's name, or absent. The card draws NO_VALUE when it has none. */
  name: string | undefined;
  /** Display-ready. "N/A", or "ID-A2309" once a push has filled it. */
  patientId: string;
  /** A file uri. `null` falls back to the initials, then to the glyph. */
  photoPath: string | null;
  /**
   * Changes whenever the photo does — put on the uri so the picture reloads.
   * Absent or null draws the bare path.
   */
  photoVersion?: string | null;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

/** The frame draws the glyph at roughly 40% of the circle, as the avatar does. */
const EMPTY_GLYPH_RATIO = 0.4;

/**
 * "Shravani Manish Lande" → "SL". First and last only: a middle name is not in
 * it, and a single-word name gives one letter. Nothing at all gives '', which
 * is how the card knows to fall back to the glyph.
 *
 * `Array.from(part)[0]`, NEVER `part[0]`. A Devanagari or emoji name can carry
 * a surrogate pair, and indexing a JS string by position splits one into half
 * a character — a lone surrogate that renders as a replacement box.
 * `Array.from` iterates code points, so it takes the whole character.
 */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter((part) => part !== '');

  if (parts.length === 0) {
    return '';
  }

  const first = Array.from(parts[0])[0] ?? '';

  if (parts.length === 1) {
    return first.toUpperCase();
  }

  const last = Array.from(parts[parts.length - 1])[0] ?? '';

  return (first + last).toUpperCase();
}

export const PatientIdentityCard: React.FC<PatientIdentityCardProps> = ({
  name,
  patientId,
  photoPath,
  photoVersion,
  containerStyle,
}) => {
  const { fs, isTablet, scale } = useResponsive();

  const avatar = isTablet ? scale(dimens.successAvatar.tablet) : dimens.successAvatar.phone;

  const circle = { width: avatar, height: avatar, borderRadius: avatar / 2 };

  const initials = name === undefined ? '' : initialsOf(name);

  // Photo first, then the initials, then the glyph. The glyph is the
  // fallback's fallback: no photo AND nothing to take letters from, which is
  // what a read that came back with nothing looks like.
  const showInitials = !photoPath && initials !== '';

  return (
    <View style={[styles.card, containerStyle]}>
      <View style={styles.identity}>
        {/* THE CIRCLE STAYS CIRCULAR. The profile frame draws the initials
            container as a rounded square (41:2707, 58x58) while the photo
            state is a circle. One card cannot have two silhouettes depending
            on whether a patient had their picture taken, so the circle wins
            for both and the designer has been told.

            The violet fill is read off the rendering of frame 41:2706, not
            off a Figma variable — get_variable_defs on that node reports only
            the primary. TO CONFIRM ON DEVICE beside a real photo: if #EFEDF9
            reads too pale next to one, it is a one-line change here. */}
        <View style={[styles.avatar, circle, showInitials && styles.initialsFill]}>
          {photoPath ? (
            // A `?v=` cache-buster, the same idea as ProfilePhotoField's
            // displayUri. The screens read the photo live, and a retake on an
            // edit saves to the SAME path — Image will not reload a uri it has
            // already shown, so the version (the image record's time) is what
            // makes the new picture appear. No version, the bare path.
            <Image
              source={{
                uri: photoVersion
                  ? `${photoPath}?v=${encodeURIComponent(photoVersion)}`
                  : photoPath,
              }}
              style={circle}
              resizeMode="cover"
            />
          ) : showInitials ? (
            <Text style={[styles.initials, { fontSize: fs('successPatientName') }]}>
              {initials}
            </Text>
          ) : (
            <AppIcon
              name="person"
              size={Math.round(avatar * EMPTY_GLYPH_RATIO)}
              color={colors.icon}
            />
          )}
        </View>

        <View style={styles.names}>
          <Text style={[styles.name, { fontSize: fs('successPatientName') }]}>
            {name === undefined || name === '' ? NO_VALUE : name}
          </Text>
          <Text style={[styles.patientId, { fontSize: fs('label') }]}>{patientId}</Text>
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

  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },

  // overflow clips a landscape photo to the circle; the glyph and the
  // initials centre.
  avatar: {
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  // The same violet as the section header strip, so the card and the two
  // cards under it read as one family. Merged after the circle, so it
  // overrides the avatar's grey without touching the radius.
  initialsFill: {
    backgroundColor: colors.successSectionHeaderBg,
  },

  // The size of the name beside it, in the one colour frame 41:2706 does
  // report as a variable.
  initials: {
    color: colors.primary,
    fontWeight: '700',
  },

  // `flex: 1` is load-bearing, and the reason is a React Native difference
  // worth knowing: flexShrink defaults to 0 here, not to 1 as on the web. The
  // avatar is a fixed circle that must not be squeezed, so without this a name
  // longer than the card runs past its padding instead of wrapping.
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
});
