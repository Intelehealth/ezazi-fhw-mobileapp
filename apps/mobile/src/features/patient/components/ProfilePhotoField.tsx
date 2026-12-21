import React from 'react';
import { Image, StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * The registration avatar — a circle, a camera badge and "Add a picture".
 * One touch target: the frame has no remove control and neither does the
 * legacy, so tapping anywhere just reopens the chooser and replaces.
 * The empty state is the registry's own `person` glyph, not a new icon.
 */
interface ProfilePhotoFieldProps {
  /** A file uri. Absent until a capture resolves; null is the empty state. */
  photoPath?: string | null;
  /**
   * Bumped by the caller on every successful capture.
   *
   * THE PATH CANNOT TELL US A RETAKE HAPPENED. The photo service names the
   * capture from the patient uuid — `patient-photos/temp/<uuid>.jpg` until the
   * save moves it up — so the discard can find it knowing only the uuid. A
   * retake therefore writes new bytes to
   * the SAME uri, `photoPath` comes back byte-identical, and an Image whose
   * `source.uri` has not changed is never re-requested. Worse, the uri is also
   * the image cache's key, so even a forced remount serves the first photo.
   *
   * This number is the only thing that differs between captures, so it is what
   * makes the uri below differ. 0, or absent, renders the bare path — which is
   * the seeded case, coming Back from the address step onto a photo that was
   * never retaken in this mount.
   */
  version?: number;
  onPress: () => void;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

/** Figma draws the glyph at roughly 40% of the circle. */
const EMPTY_GLYPH_RATIO = 0.4;

/**
 * DISPLAY ONLY. The bare `photoPath` is what the form holds, what the draft
 * carries and what lands in `patient_photo`; the query exists between here and
 * the image loader and nowhere else. Android resolves a `file://` uri by its
 * path, which excludes the query, while the cache keys on the whole uri — so
 * the file still opens and the stale bitmap is bypassed.
 */
const displayUri = (photoPath: string, version?: number) =>
  version ? `${photoPath}?v=${version}` : photoPath;

export const ProfilePhotoField: React.FC<ProfilePhotoFieldProps> = ({
  photoPath,
  version,
  onPress,
  containerStyle,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();

  const size = isTablet ? scale(dimens.registrationAvatar.tablet) : dimens.registrationAvatar.phone;
  const badge = isTablet
    ? scale(dimens.registrationPhotoBadge.tablet)
    : dimens.registrationPhotoBadge.phone;
  const captionGap = isTablet
    ? scale(dimens.registrationPhotoCaptionGap.tablet)
    : dimens.registrationPhotoCaptionGap.phone;

  const circle = { width: size, height: size, borderRadius: size / 2 };
  const caption = t('patient.personal.addPicture');

  return (
    <View style={[styles.wrapper, containerStyle]}>
      <TouchableOpacity
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={caption}
        activeOpacity={0.8}
      >
        <View style={[styles.avatar, circle]}>
          {photoPath ? (
            <Image
              source={{ uri: displayUri(photoPath, version) }}
              style={circle}
              resizeMode="cover"
            />
          ) : (
            <AppIcon
              name="person"
              size={Math.round(size * EMPTY_GLYPH_RATIO)}
              color={colors.icon}
            />
          )}
        </View>

        <View
          style={[
            styles.badge,
            { width: badge, height: badge, borderRadius: badge / 2 },
          ]}
        >
          <AppIcon name="camera" size={Math.round(badge / 2)} color={colors.primary} />
        </View>
      </TouchableOpacity>

      <Text
        style={[styles.caption, { fontSize: fs('registrationSubtitle'), marginTop: captionGap }]}
      >
        {caption}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
  },

  // overflow clips a landscape photo to the circle; the empty glyph centres.
  avatar: {
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },

  // Figma: 36.5 circle on #EFE8FF, overlapping the avatar's bottom-right edge.
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    backgroundColor: colors.registrationBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  caption: {
    color: colors.darkGray,
  },
});
