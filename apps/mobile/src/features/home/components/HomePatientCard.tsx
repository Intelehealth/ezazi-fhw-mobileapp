import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { colors, dimens, letterSpacing } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { InitialsAvatar } from '@/core/ui/InitialsAvatar';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { HOME_TEST_IDS } from '../testIds';

/**
 * One patient card on Home. Figma 1:23472.
 *
 * Initials box, then name, details and stage, then "Observation due" with a
 * pill or a time, then the ring, then a chevron. Every field but the name is
 * optional; a missing one is not drawn. The observation and ring values come
 * from the labour module as props; nothing here works them out.
 */

export type HomePatientObservation = { kind: 'dueNow' } | { kind: 'inMinutes'; minutes: number };

export interface HomePatientRing {
  value: number;
  tone: 'due' | 'soon';
}

export interface HomePatientCardProps {
  name: string;
  openmrsId?: string; // shown as given, e.g. "ID-987653"
  age?: number;
  bedNumber?: string;
  stage?: number;
  observation?: HomePatientObservation; // from the labour module
  ring?: HomePatientRing; // from the labour module
  onPress?: () => void;
  testID?: string;
}

const RING_COLORS = {
  due: { track: colors.ringDueTrack, arc: colors.ringDueArc, number: colors.ringDueArc },
  soon: { track: colors.ringSoonTrack, arc: colors.ringSoonArc, number: colors.ringSoonNumber },
} as const;

export const HomePatientCard: React.FC<HomePatientCardProps> = ({
  name,
  openmrsId,
  age,
  bedNumber,
  stage,
  observation,
  ring,
  onPress,
  testID,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale, fs } = useResponsive();

  const size = (token: { phone: number; tablet: number }): number =>
    isTablet ? scale(token.tablet) : token.phone;

  const minHeight = size(dimens.patientCardHeight);
  const radius = size(dimens.patientCardRadius);
  const padX = size(dimens.patientCardPadX);
  const avatar = size(dimens.patientCardAvatar);
  const avatarRadius = size(dimens.homeAvatarRadius);
  const avatarGap = size(dimens.patientCardAvatarGap);
  const textGap = size(dimens.patientCardTextGap);
  const columnGap = size(dimens.patientCardColumnGap);
  const obsGap = size(dimens.patientCardObsGap);
  const pillHeight = size(dimens.patientCardPillHeight);
  const pillPadX = size(dimens.patientCardPillPadX);
  const ringSize = size(dimens.patientCardRing);
  const ringStroke = size(dimens.patientCardRingStroke);
  const ringGap = size(dimens.patientCardRingGap);
  const chevronGap = size(dimens.patientCardChevronGap);
  const chevron = size(dimens.patientCardChevron);
  const nameLineH = size(dimens.patientCardNameLineHeight);
  const metaLineH = size(dimens.patientCardMetaLineHeight);
  const stageLineH = size(dimens.patientCardStageLineHeight);

  // Name, detail and stage lines are at least 1.2x (Lato's own height) so g, j, p, q and y
  // keep their tails; the gaps shrink by the same amount, so nothing moves. The rest are 100%.
  const nameSize = fs('patientCardName');
  const metaSize = fs('patientCardMeta');
  const stageSize = fs('patientCardStage');
  const obsTitleSize = fs('patientCardObsTitle');
  const tagSize = fs('patientCardTag');
  const ringNumberSize = fs('patientCardRingNumber');

  let idLine: string | undefined;
  if (openmrsId !== undefined && age !== undefined) {
    idLine = t('home.patientIdAge', { id: openmrsId, age });
  } else if (openmrsId !== undefined) {
    idLine = openmrsId;
  } else if (age !== undefined) {
    idLine = t('home.patientAge', { age });
  }
  const bedLine = bedNumber !== undefined ? t('home.bedNumber', { bed: bedNumber }) : undefined;
  const stageLine = stage !== undefined ? t('home.stage', { stage }) : undefined;
  const obsTitle = observation ? t('home.observationDue') : undefined;
  let obsTag: string | undefined;
  if (observation?.kind === 'dueNow') {
    obsTag = t('home.dueNow');
  } else if (observation?.kind === 'inMinutes') {
    obsTag = t('home.dueInMinutes', { minutes: observation.minutes });
  }
  // A screen reader hears the lines that are drawn, in order. The ring number is
  // left out: its meaning comes from the labour module and is not shown as words.
  const a11yLabel = [name, idLine, bedLine, stageLine, obsTitle, obsTag]
    .filter((line): line is string => line !== undefined)
    .join(', ');

  const metaStyle = [styles.meta, { fontSize: metaSize, lineHeight: metaLineH }];
  const tagStyle = {
    fontSize: tagSize,
    lineHeight: tagSize,
    letterSpacing: letterSpacing.patientCardTag,
  };

  return (
    <TouchableOpacity
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      style={[styles.card, { minHeight, borderRadius: radius, paddingHorizontal: padX }]}
    >
      <InitialsAvatar name={name} size={avatar} cornerRadius={avatarRadius} />

      {/* In React Native, flex: 1 already gives the column a zero basis: it takes only
          the space left in the row, so a long name ends in the ellipsis. */}
      <View style={[styles.textColumn, { marginLeft: avatarGap }]}>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[styles.name, { fontSize: nameSize, lineHeight: nameLineH }]}
        >
          {name}
        </Text>
        {/* Only the ID / age line may wrap; no-break spaces in en.json keep "Age : N" whole.
            The bed line tucks up by the extra line height, so the pair keeps its spacing. */}
        {idLine !== undefined && (
          <Text numberOfLines={2} ellipsizeMode="tail" style={[metaStyle, { marginTop: textGap }]}>
            {idLine}
          </Text>
        )}
        {bedLine !== undefined && (
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[
              metaStyle,
              { marginTop: idLine === undefined ? textGap : metaSize - metaLineH },
            ]}
          >
            {bedLine}
          </Text>
        )}
        {stageLine !== undefined && (
          <Text
            numberOfLines={1}
            style={[
              styles.stage,
              { fontSize: stageSize, lineHeight: stageLineH, marginTop: textGap },
            ]}
          >
            {stageLine}
          </Text>
        )}
      </View>

      {observation && (
        <View style={[styles.rightBlock, { marginLeft: columnGap }]}>
          <Text
            numberOfLines={1}
            style={[styles.obsTitle, { fontSize: obsTitleSize, lineHeight: obsTitleSize }]}
          >
            {obsTitle}
          </Text>
          <View style={[styles.slot, { marginTop: obsGap, minHeight: pillHeight }]}>
            {observation.kind === 'dueNow' ? (
              <View
                testID={HOME_TEST_IDS.patientCard.dueNow}
                style={[
                  styles.pill,
                  {
                    minHeight: pillHeight,
                    borderRadius: pillHeight / 2,
                    paddingHorizontal: pillPadX,
                  },
                ]}
              >
                <Text style={[styles.tag, styles.pillText, tagStyle]}>{obsTag}</Text>
              </View>
            ) : (
              <Text
                testID={HOME_TEST_IDS.patientCard.dueIn}
                style={[styles.tag, styles.timeText, tagStyle]}
              >
                {obsTag}
              </Text>
            )}
          </View>
        </View>
      )}

      {ring && (
        <View style={[styles.fixed, { marginLeft: ringGap, width: ringSize, height: ringSize }]}>
          <RingArc size={ringSize} stroke={ringStroke} tone={ring.tone} />
          <View style={[StyleSheet.absoluteFill, styles.ringCentre]}>
            <Text
              style={[
                styles.ringNumber,
                {
                  fontSize: ringNumberSize,
                  lineHeight: ringNumberSize,
                  color: RING_COLORS[ring.tone].number,
                },
              ]}
            >
              {String(ring.value)}
            </Text>
          </View>
        </View>
      )}

      <View style={[styles.fixed, { marginLeft: chevronGap }]}>
        <AppIcon name="chevronRightLine" size={chevron} color={colors.icon} />
      </View>
    </TouchableOpacity>
  );
};

/**
 * A light full-circle track and a strong arc of about 232°, from just past
 * 1 o'clock (−54°) clockwise round the bottom to just below 9 o'clock (178°),
 * as the Figma ring. A fixed look, not progress.
 */
const RingArc: React.FC<{ size: number; stroke: number; tone: HomePatientRing['tone'] }> = ({
  size,
  stroke,
  tone,
}) => {
  const { track, arc } = RING_COLORS[tone];
  const c = size / 2;
  const r = (size - stroke) / 2;
  // Angles clockwise from 3 o'clock, y growing downward.
  const START = (-54 * Math.PI) / 180;
  const END = (178 * Math.PI) / 180;
  // More than 180°, so the large-arc flag is 1; clockwise, so the sweep flag is 1.
  const d = `M ${c + r * Math.cos(START)} ${c + r * Math.sin(START)} A ${r} ${r} 0 1 1 ${c + r * Math.cos(END)} ${c + r * Math.sin(END)}`;

  return (
    <Svg testID={HOME_TEST_IDS.patientCard.ring} width={size} height={size}>
      <Circle cx={c} cy={c} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      <Path d={d} stroke={arc} strokeWidth={stroke} strokeLinecap="round" fill="none" />
    </Svg>
  );
};

// --- Styles -----------------------------------------------------------------
const styles = StyleSheet.create({
  // minHeight, never height: the text column can grow.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.borderFigma,
  },

  textColumn: {
    flex: 1,
    minWidth: 0,
  },

  name: {
    fontWeight: '700',
    color: colors.patientCardName,
  },

  meta: {
    fontWeight: '400',
    color: colors.patientListMeta,
  },

  // Figma asks for SemiBold (600); Lato ships no 600 face, so Text draws it Bold.
  stage: {
    fontWeight: '600',
    color: colors.primary,
  },

  rightBlock: {
    flexShrink: 0,
    alignItems: 'flex-end',
  },

  obsTitle: {
    fontWeight: '700',
    color: colors.patientCardName,
  },

  slot: {
    justifyContent: 'center',
  },

  pill: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.observationPillBg,
  },

  tag: {
    fontWeight: '700',
  },

  pillText: {
    color: colors.primary,
    textAlign: 'center',
  },

  timeText: {
    color: colors.observationTime,
  },

  fixed: {
    flexShrink: 0,
  },

  ringCentre: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  ringNumber: {
    fontWeight: '700',
    letterSpacing: letterSpacing.patientCardRingNumber,
  },
});
