import React, { useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, dimens, spacing } from '@/core/config/theme';
import { MAX_TEXT_SCALE, Text } from '@/core/ui/Text';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { ProviderSummary } from '../stores/useFacilityDoctors';
import { AltArrowDownIcon } from './icons/AltArrowDownIcon';
import { MagnifierIcon } from './icons/MagnifierIcon';
import { DOCTOR_LIST_GAP, PregnancyDetailsDoctorList } from './PregnancyDetailsDoctorList';
import { PregnancyDetailsFieldLabel } from './PregnancyDetailsFieldLabel';
import { pregnancyDetailsColors } from './pregnancyDetailsColors';

/**
 * A doctor field: the box is a search box (magnifier, text, chevron), and the
 * matching doctors drop down under it. Typing never stores; only a row tap does.
 * Holds only whether the list is open and what is typed; the form owns the pick.
 */
interface PregnancyDetailsDoctorFieldProps {
  label: string;
  optional?: boolean;
  doctors: ProviderSummary[];
  /** The stored id half, or ''. */
  selectedUuid: string;
  /** Shown in the box while the list is shut; '' shows the placeholder. */
  selectedName: string;
  onSelect: (uuid: string, name: string) => void;
  /** Secondary only. */
  showNotApplicable?: boolean;
  /** True: a tap calls `onBlockedPress` and the list stays shut. */
  blocked?: boolean;
  onBlockedPress?: () => void;
  /** Told when the list opens or shuts, so the step can make room under it. */
  onOpenChange?: (open: boolean) => void;
  error?: string;
}

/** The text box's padding and the search icon's gap: Figma 18 and 12, ÷ 1.3333. */
const BOX_PADDING = 13.5;
const ICON_GAP = 9;

export const PregnancyDetailsDoctorField: React.FC<PregnancyDetailsDoctorFieldProps> = ({
  label,
  optional,
  doctors,
  selectedUuid,
  selectedName,
  onSelect,
  showNotApplicable,
  blocked = false,
  onBlockedPress,
  onOpenChange,
  error,
}) => {
  const { t } = useTranslation();
  const { fs, cornerRadius, isTablet, scale } = useResponsive();
  const inputRef = useRef<TextInput>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone; // Figma 24
  const box = {
    borderRadius: cornerRadius,
    paddingHorizontal: isTablet ? scale(BOX_PADDING) : BOX_PADDING,
  };
  const iconGap = isTablet ? scale(ICON_GAP) : ICON_GAP;

  const setListOpen = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  // A fresh search each time: the box empties and every doctor shows.
  const openList = () => {
    setQuery('');
    setListOpen(true);
  };

  const shutList = () => {
    setListOpen(false);
    inputRef.current?.blur();
  };

  const pick = (uuid: string, name: string) => {
    setListOpen(false);
    Keyboard.dismiss();
    onSelect(uuid, name);
  };

  return (
    <View style={open && styles.raised}>
      <PregnancyDetailsFieldLabel label={label} optional={optional} />

      <View>
        <View style={[styles.box, box, !!error && styles.boxError]}>
          <View style={{ marginRight: iconGap }}>
            <MagnifierIcon size={iconSize} color={colors.primaryTextFigma} />
          </View>
          <TextInput
            maxFontSizeMultiplier={MAX_TEXT_SCALE}
            ref={inputRef}
            style={[styles.input, { fontSize: fs('input') }]}
            value={open ? query : selectedName}
            onChangeText={(text) => {
              setQuery(text);
              if (!open) setListOpen(true);
            }}
            onFocus={openList}
            onBlur={() => setListOpen(false)}
            placeholder={t('pregnancyDetails.admission.doctorPlaceholder')}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={label}
            editable={!blocked}
            autoCorrect={false}
          />
          <Pressable
            onPress={() => {
              if (open) {
                shutList();
              } else {
                openList();
                inputRef.current?.focus();
              }
            }}
            disabled={blocked}
            hitSlop={spacing.sm}
            accessibilityRole="button"
            accessibilityLabel={t('pregnancyDetails.admission.a11y.toggleDoctorList')}
            accessibilityState={{ expanded: open, disabled: blocked }}
          >
            <AltArrowDownIcon size={iconSize} color={pregnancyDetailsColors.doctorChevron} />
          </Pressable>
          {/* Secondary before primary: the whole box answers with the toast. */}
          {blocked && (
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onBlockedPress}
              accessibilityRole="button"
              accessibilityLabel={label}
            />
          )}
        </View>

        {open && (
          <View style={styles.dropdown}>
            <PregnancyDetailsDoctorList
              doctors={doctors}
              query={query}
              selectedUuid={selectedUuid}
              showNotApplicable={showNotApplicable}
              onSelect={pick}
            />
          </View>
        )}
      </View>

      {!!error && <Text style={[styles.errorText, { fontSize: fs('error') }]}>{error}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  // Over the fields below while open; Android draws a later sibling on top otherwise.
  raised: {
    zIndex: 1,
  },

  // PregnancyDetailsTextField's inputRow, so the doctor box lines up with the others.
  box: {
    height: dimens.inputHeight,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.registrationFieldBorder,
    flexDirection: 'row',
    alignItems: 'center',
  },

  boxError: {
    borderColor: colors.error,
  },

  input: {
    flex: 1,
    alignSelf: 'stretch',
    textAlignVertical: 'center',
    color: colors.primaryTextFigma,
    padding: 0,
    fontFamily: 'Lato_400Regular',
  },

  // Just under the box, full width, over whatever comes below.
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: DOCTOR_LIST_GAP,
    zIndex: 1,
  },

  errorText: {
    color: colors.error,
    marginTop: 4,
  },
});
