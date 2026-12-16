import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, dimens } from '@/core/config/theme';
import { AppIcon } from '@/core/ui/icons';
import { Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

/**
 * One accordion card on the patient detail screen — a violet header strip and
 * a body holding whatever it is given. PERSONAL DETAILS and ADDRESS are both
 * this component; the grid inside is the screen's.
 *
 * CONTROLLED. `expanded` belongs to the screen, so both cards' open state
 * lives in one place and this component holds none of it.
 *
 * THE HEADER IS THREE SIBLINGS, NEVER A PRESSABLE AROUND A PRESSABLE. React
 * Native's Pressable sets `accessible={true}` unless told otherwise, and an
 * accessible node swallows its descendants — so wrapping the strip in one
 * would collapse the whole header into a single button and TalkBack would
 * never reach Edit at all. The strip is a plain View; the title, Edit and the
 * chevron are each their own target. Do not nest them again.
 *
 * Translates nothing — every string, the two accessibility labels included,
 * arrives interpolated.
 */
interface SummarySectionProps {
  /** Uppercased by `textTransform`, so the string table keeps its own case. */
  title: string;
  /** The grid. Unmounted, not hidden, while collapsed. */
  children: React.ReactNode;
  expanded: boolean;
  onToggle: () => void;
  /** Left out: no Edit is drawn (a patient another nurse registered). */
  onEdit?: () => void;
  editLabel: string;
  /** Already interpolated by the caller — "Collapse Personal Details". */
  a11yToggleLabel: string;
  a11yEditLabel: string;
  /** Placement only (margins) — never colors or sizing. */
  containerStyle?: StyleProp<ViewStyle>;
}

export const SummarySection: React.FC<SummarySectionProps> = ({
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
    : dimens.successSectionRadius.phone;
  // The same token both registration screens read for a field glyph — the
  // chevrons across the flow have to agree.
  const chevron = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone;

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

        {onEdit !== undefined && (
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
        )}

        {/* Tappable, and deliberately silent to a screen reader: it does the
            same thing as the title beside it, and announcing both would read
            "Collapse Personal Details, button" out twice. Hiding it from the
            accessibility tree does not affect touch. */}
        <Pressable
          style={styles.chevron}
          onPress={onToggle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={expanded ? undefined : styles.chevronCollapsed}>
            <AppIcon name="chevronDown" size={chevron} color={colors.primary} />
          </View>
        </Pressable>
      </View>

      {expanded && <View style={styles.body}>{children}</View>}
    </View>
  );
};

const styles = StyleSheet.create({
  // Figma 1:22972. `overflow` clips the header strip's fill to the rounded
  // corners — without it the violet squares off at the top two.
  card: {
    backgroundColor: colors.white,
    borderWidth: 1.333,
    borderColor: colors.successSectionBorder,
    overflow: 'hidden',
  },

  // `stretch` is load-bearing, not the default left in by accident: it makes
  // every target the full height of the strip, so there is no dead band above
  // or below the words. The strip's own height comes from the tallest child,
  // which is Edit — see below.
  header: {
    backgroundColor: colors.successSectionHeaderBg,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 15,
  },

  // flex 1, so everything from the left edge to where Edit begins toggles the
  // card — not just the width of the words.
  toggle: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 11,
  },

  // 14 = the strip's 11 plus the 3 this label carried when it sat inside the
  // strip's own padding. It is what holds the header at the frame's height
  // now that the padding lives on the children; change it and the strip
  // shrinks. The horizontal 7 is the label's hit area — it is a small target.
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

  // No padding of its own: `stretch` gives it the strip's height already.
  chevron: {
    justifyContent: 'center',
    marginLeft: 12,
  },

  // There is no `chevronUp` in iconPaths and this screen does not earn one:
  // the glyph is symmetrical about its vertical axis, so a half turn is the
  // up arrow. No animation — LayoutAnimation is used nowhere in this repo and
  // introducing it is not this screen's job.
  chevronCollapsed: {
    transform: [{ rotate: '180deg' }],
  },

  body: {
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
});
