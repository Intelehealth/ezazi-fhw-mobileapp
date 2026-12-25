import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { InitialsAvatar } from '@/core/ui/InitialsAvatar';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { PickCheckbox } from './PickCheckbox';

/**
 * One patient card on End Shift: initials, name, ID, stage and a checkbox.
 * Figma 172:4964. The whole card is the checkbox: tapping it picks or unpicks.
 * The stage arrives ready; this card works nothing out.
 */
export interface ShiftPatientRowProps {
  name: string;
  /** The OpenMRS ID. Left out, its line is not drawn. */
  openmrsId?: string;
  /** Left out, its line is not drawn. */
  stage?: number;
  checked: boolean;
  onToggle?: () => void;
  testID?: string;
}

export const ShiftPatientRow: React.FC<ShiftPatientRowProps> = ({
  name,
  openmrsId,
  stage,
  checked,
  onToggle,
  testID,
}) => {
  const { t } = useTranslation();
  const { fs, isTablet, scale } = useResponsive();

  const pick = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;

  const radius = pick(dimens.shiftCardRadius);
  const borderWidth = pick(dimens.shiftCardBorder);
  const padX = pick(dimens.shiftCardPadX);
  const padY = pick(dimens.shiftCardPadY);
  const avatar = pick(dimens.shiftAvatar);
  const avatarRadius = pick(dimens.shiftAvatarRadius);
  const avatarGap = pick(dimens.shiftAvatarGap);
  const textGap = pick(dimens.shiftTextGap);
  const checkboxGap = pick(dimens.shiftCheckboxGap);

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={name}
      onPress={onToggle}
      activeOpacity={0.7}
      style={[
        styles.card,
        { borderRadius: radius, borderWidth, paddingHorizontal: padX, paddingVertical: padY },
      ]}
    >
      <InitialsAvatar name={name} size={avatar} cornerRadius={avatarRadius} />

      <View style={[styles.column, { marginLeft: avatarGap, marginRight: checkboxGap }]}>
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            { fontSize: fs('shiftPatientName'), lineHeight: pick(dimens.shiftNameLineHeight) },
          ]}
        >
          {name}
        </Text>

        {openmrsId ? (
          <Text
            numberOfLines={1}
            style={[
              styles.id,
              {
                fontSize: fs('shiftPatientId'),
                lineHeight: pick(dimens.shiftIdLineHeight),
                marginTop: textGap,
              },
            ]}
          >
            {openmrsId}
          </Text>
        ) : null}

        {stage !== undefined ? (
          <Text
            style={[
              styles.stage,
              {
                fontSize: fs('shiftPatientStage'),
                lineHeight: pick(dimens.shiftStageLineHeight),
                marginTop: textGap,
              },
            ]}
          >
            {t('endShift.stage', { stage })}
          </Text>
        ) : null}
      </View>

      <PickCheckbox checked={checked} />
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

  column: {
    flex: 1,
  },

  name: {
    color: colors.shiftText,
    fontWeight: '700',
  },

  id: {
    color: colors.shiftPatientId,
    fontWeight: '400',
  },

  stage: {
    color: colors.primary,
    fontWeight: '700',
  },
});
