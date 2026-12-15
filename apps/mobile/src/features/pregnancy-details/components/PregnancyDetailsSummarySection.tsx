import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { AltArrowDownIcon } from './icons/AltArrowDownIcon';

/**
 * One review card: a violet header (title, Edit, chevron) over a body. A copy
 * of the patient feature's SummarySection with the Figma chevron. Controlled;
 * translates nothing. The header is three sibling Pressables, never nested.
 */
interface PregnancyDetailsSummarySectionProps {
  /** Uppercased by `textTransform`; the string table keeps its own case. */
  title: string;
  /** The grid. Unmounted, not hidden, while collapsed. */
  children: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  editLabel: string;
  /** Already interpolated by the caller — "Collapse Admission". */
  a11yToggleLabel: string;
  a11yEditLabel: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const PregnancyDetailsSummarySection: React.FC<PregnancyDetailsSummarySectionProps> = ({
  title,
  children,
  expanded,
  onToggle,
  onEdit,
  editLabel,
  a11yToggleLabel,
  a11yEditLabel,
  containerStyle,
}) => {
  const { fs, isTablet, scale } = useResponsive();

  const radius = isTablet
    ? scale(dimens.successSectionRadius.tablet)
    : dimens.successSectionRadius.phone; // Figma 20
  const chevron = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone; // Figma 24

  return (
    <View style={[styles.card, { borderRadius: radius }, containerStyle]}>
      <View style={styles.header}>
        <Pressable
          style={styles.toggle}
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={a11yToggleLabel}
          accessibilityState={{ expanded }}
        >
          <Text style={[styles.title, { fontSize: fs('successSectionTitle') }]}>{title}</Text>
        </Pressable>

        <Pressable
          style={styles.edit}
          onPress={onEdit}
          accessibilityRole="button"
          accessibilityLabel={a11yEditLabel}
        >
          <Text style={[styles.editLabel, { fontSize: fs('successSectionTitle') }]}>
            {editLabel}
          </Text>
        </Pressable>

        {/* Silent to a screen reader: the title beside it does the same job.
            Hiding it from the accessibility tree does not affect touch. */}
        <Pressable
          style={styles.chevron}
          onPress={onToggle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={expanded ? undefined : styles.chevronCollapsed}>
            <AltArrowDownIcon size={chevron} color={colors.primary} />
          </View>
        </Pressable>
      </View>

      {expanded && <View style={styles.body}>{children}</View>}
    </View>
  );
};

const styles = StyleSheet.create({
  // Figma 1:22178. `overflow` clips the header fill to the rounded corners.
  card: {
    backgroundColor: colors.white,
    borderWidth: 1.333,
    borderColor: colors.successSectionBorder,
    overflow: 'hidden',
  },

  // `stretch`: every target is the strip's full height.
  header: {
    backgroundColor: colors.successSectionHeaderBg,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 15,
  },

  toggle: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 11,
  },

  // The 14 holds the strip at the frame's height; 7 widens a small target.
  edit: {
    justifyContent: 'center',
    paddingHorizontal: 7,
    paddingVertical: 14,
  },

  editLabel: {
    color: colors.primary,
    fontWeight: '700',
  },

  title: {
    color: colors.primary,
    fontWeight: '700',
    letterSpacing: 1.82,
    textTransform: 'uppercase',
  },

  chevron: {
    justifyContent: 'center',
    marginLeft: 12,
  },

  // The glyph is symmetric, so a half turn is the up arrow.
  chevronCollapsed: {
    transform: [{ rotate: '180deg' }],
  },

  body: {
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
});
