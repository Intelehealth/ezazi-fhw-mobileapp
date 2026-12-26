import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { InitialsAvatar } from '@/core/ui/InitialsAvatar';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { PickCheckbox } from './PickCheckbox';

/**
 * One card on the End Shift screens: initials, a name, two lines under it and
 * a checkbox. Figma 172:4964 (patients) and 172:5014 (nurses). The whole card
 * is the button: tapping it picks or unpicks. The texts arrive ready.
 * With no `checked` the card is a picture (the Confirm Handover modal,
 * Figma 172:4650): a plain View, no checkbox, no role.
 */
interface ShiftPickCardBase {
  name: string;
  /** Drawn in the grey ID line style. Left out, its line is not drawn. */
  detail?: string;
  /** Drawn in the purple stage line style. Left out, its line is not drawn. */
  tag?: string;
  /** The Confirm Handover modal's nurse card: chip fill, no border, smaller corners. Default: white with the outline. */
  filled?: boolean;
  testID?: string;
}

/** Pick mode: the card is a button with a checkbox, so it must name its role. */
interface ShiftPickCardPick extends ShiftPickCardBase {
  checked: boolean;
  /** "checkbox" when many can be picked, "radio" when only one can. */
  accessibilityRole: 'checkbox' | 'radio';
  onToggle?: () => void;
}

/** Picture mode (no `checked`): not a button, no checkbox, no role. */
interface ShiftPickCardPicture extends ShiftPickCardBase {
  checked?: undefined;
  accessibilityRole?: undefined;
  onToggle?: undefined;
}

export type ShiftPickCardProps = ShiftPickCardPick | ShiftPickCardPicture;

export const ShiftPickCard: React.FC<ShiftPickCardProps> = ({
  name,
  detail,
  tag,
  checked,
  accessibilityRole,
  filled = false,
  onToggle,
  testID,
}) => {
  const { fs, isTablet, scale } = useResponsive();

  const pick = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;

  // Figma rounds the Confirm Handover nurse card less than the list cards.
  const radius = pick(filled ? dimens.handoverNurseRadius : dimens.shiftCardRadius);
  const borderWidth = pick(dimens.shiftCardBorder);
  const padX = pick(dimens.shiftCardPadX);
  const padY = pick(dimens.shiftCardPadY);
  const avatar = pick(dimens.shiftAvatar);
  const avatarRadius = pick(dimens.shiftAvatarRadius);
  const avatarGap = pick(dimens.shiftAvatarGap);
  const textGap = pick(dimens.shiftTextGap);
  const checkboxGap = pick(dimens.shiftCheckboxGap);

  const picture = checked === undefined;
  // A screen reader hears every line, so two people with the same name sound different.
  const spokenLabel = [name, detail, tag].filter(Boolean).join(', ');

  const cardStyle = [
    styles.card,
    { borderRadius: radius, borderWidth, paddingHorizontal: padX, paddingVertical: padY },
    filled && styles.filled,
  ];

  const content = (
    <>
      <InitialsAvatar name={name} size={avatar} cornerRadius={avatarRadius} />

      <View
        style={[styles.column, { marginLeft: avatarGap, marginRight: picture ? 0 : checkboxGap }]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            { fontSize: fs('shiftPatientName'), lineHeight: pick(dimens.shiftNameLineHeight) },
          ]}
        >
          {name}
        </Text>

        {detail ? (
          <Text
            numberOfLines={1}
            style={[
              styles.detail,
              {
                fontSize: fs('shiftPatientId'),
                lineHeight: pick(dimens.shiftIdLineHeight),
                marginTop: textGap,
              },
            ]}
          >
            {detail}
          </Text>
        ) : null}

        {tag ? (
          <Text
            numberOfLines={1}
            style={[
              styles.tag,
              {
                fontSize: fs('shiftPatientStage'),
                lineHeight: pick(dimens.shiftStageLineHeight),
                marginTop: textGap,
              },
            ]}
          >
            {tag}
          </Text>
        ) : null}
      </View>

      {picture ? null : <PickCheckbox checked={checked} />}
    </>
  );

  if (picture) {
    return (
      <View testID={testID} style={cardStyle}>
        {content}
      </View>
    );
  }

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ checked }}
      accessibilityLabel={spokenLabel}
      onPress={onToggle}
      activeOpacity={0.7}
      style={cardStyle}
    >
      {content}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  // Initials box and checkbox are centred on the text column.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.shiftCardBorder,
  },

  // The Confirm Handover modal's nurse card (Figma 172:4650): #EFEDF9 fill, no outline.
  filled: {
    backgroundColor: colors.shiftChipBg,
    borderWidth: 0,
  },

  column: {
    flex: 1,
  },

  name: {
    color: colors.shiftText,
    fontWeight: '700',
  },

  detail: {
    color: colors.shiftPatientId,
    fontWeight: '400',
  },

  tag: {
    color: colors.primary,
    fontWeight: '700',
  },
});
