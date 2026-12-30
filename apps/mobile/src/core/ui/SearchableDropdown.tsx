import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, deliveryUi, dimens, radii, spacing } from '@/core/config/theme';

import { controlLook, type ChoiceOption } from './controlLook';
import { useControlSizes } from './hooks/useControlSizes';
import { AppIcon, CheckIcon } from './icons';
import { useResponsive } from './hooks/useResponsive';
import { filterOptions, placeCard, removeValue, toggleMulti, type Anchor } from './pickers/dropdownLogic';
import { Text } from './Text';

interface DropdownBase {
  /** The field's name for screen readers, e.g. "Mode of delivery". */
  label: string;
  options: readonly ChoiceOption[];
  /** Shown in the closed field and in the search box, e.g. "Search mode of delivery". */
  placeholder: string;
  error?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** A magnifier at the left of the closed field (Figma "Medications for AMTSL"; "Mode of delivery" has none). */
  showSearchIcon?: boolean;
  /** QA locator; the parts are `<id>-search`, `<id>-card`, `<id>-option-<value>`, `<id>-remove-<value>`. */
  testID?: string;
}

interface SingleDropdown extends DropdownBase {
  multiple?: false;
  value: string | null;
  onChange: (value: string) => void;
}

interface MultiDropdown extends DropdownBase {
  multiple: true;
  /** In the order the person picked them. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** A value that stands alone ("None"): picking it clears the rest, picking anything else clears it. */
  exclusiveValue?: string;
}

export type SearchableDropdownProps = SingleDropdown | MultiDropdown;

const WANTED_ROWS = 5; // Figma "Mode of delivery" list shows five rows before it scrolls
const MIN_ROWS = 3;
const REMEASURE_DELAYS_MS = [100, 300]; // after the keyboard event, once the screen under the card has moved

/**
 * A choice from a longer list, drawn as Figma's dropdown card: the field turns into a search box and the list opens
 * right under it (frames "Mode of delivery", "Medications for AMTSL"). Single choice, or several with `multiple`
 * (the picks stay under the field with a remove icon, in click order). The component knows nothing about the field:
 * what "None" or "Other" means is the screen's business.
 */
export const SearchableDropdown: React.FC<SearchableDropdownProps> = (props) => {
  const { label, options, placeholder, error, disabled, readOnly, showSearchIcon, testID } = props;
  const { t } = useTranslation();
  const sizes = useControlSizes();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // Read out here, in the app's window: a Modal reports 0 for the tablet taskbar (see PickerSheet).
  const { bottom: bottomInset } = useSafeAreaInsets();
  const fieldRef = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // The field's place in the window. Read again whenever the keyboard comes or goes: the screen under the Modal
  // resizes and scrolls its content then, and a place measured once at open would leave the card (and its search box)
  // where the field used to be, with the real field above it.
  const measure = () => fieldRef.current?.measureInWindow?.((x, y, width, height) => setAnchor({ x, y, width, height }));
  const measureRef = useRef(measure);
  measureRef.current = measure;

  useEffect(() => {
    if (!open) return undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    // The screen settles a moment after the keyboard event (its own animation): measure now and again after it.
    const remeasure = () => {
      measureRef.current();
      for (const delay of REMEASURE_DELAYS_MS) timers.push(setTimeout(() => measureRef.current(), delay));
    };
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
      remeasure();
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
      remeasure();
    });
    return () => {
      shown.remove();
      hidden.remove();
      timers.forEach(clearTimeout);
      setKeyboardHeight(0);
    };
  }, [open]);

  const selectedValues: readonly string[] = props.multiple ? props.value : props.value === null ? [] : [props.value];
  const picked = props.multiple ? undefined : options.find((option) => option.value === props.value);
  const labelOf = (value: string) => options.find((option) => option.value === value)?.label ?? value;
  const look = controlLook({ disabled, error, focused: open }, sizes.skin);
  const delivery = sizes.skin === 'delivery';
  const { fromFigma, fromFigmaExact } = useResponsive();
  // Figma list rows: the check square of every row (AMTSL), a picked value as a pill with a leading check.
  const pillHeight = sizes.isTablet ? Math.max(dimens.minTouchTarget, fromFigma(deliveryUi.pickHeight)) : deliveryUi.phone.fieldHeight;
  // 2026-12-11: Figma 1:15032 rows carry the 23 check square, so they sit 55 apart (54 in the single list, 1:15016).
  const deliveryTablet = delivery && sizes.isTablet;
  const rowHeight = deliveryTablet && props.multiple ? Math.max(dimens.minTouchTarget, fromFigma(deliveryUi.listCheckRowHeight)) : sizes.rowHeight;

  const openList = () => {
    Keyboard.dismiss();
    // Open at once under a guess, then move to the measured place (the measure is asynchronous).
    setAnchor({ x: spacing.md, y: windowHeight / 3, width: windowWidth - 2 * spacing.md, height: sizes.height });
    setOpen(true);
    measure();
  };
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const choose = (value: string) => {
    if (props.multiple) {
      props.onChange(toggleMulti(props.value, value, props.exclusiveValue));
      return;
    }
    props.onChange(value);
    close();
  };

  const listed = filterOptions(options, query);
  const place = anchor
    ? placeCard(anchor, windowHeight, keyboardHeight, spacing.xs, WANTED_ROWS * rowHeight, MIN_ROWS * rowHeight, bottomInset)
    : null;

  return (
    <View>
      <Pressable
        ref={fieldRef}
        testID={testID}
        accessibilityRole="combobox"
        accessibilityLabel={label}
        accessibilityValue={{ text: props.multiple ? props.value.map(labelOf).join(', ') || placeholder : (picked?.label ?? placeholder) }}
        accessibilityState={{ disabled: !!disabled || !!readOnly, expanded: open }}
        disabled={disabled || readOnly}
        onPress={openList}
        style={[
          styles.field,
          {
            minHeight: sizes.height,
            borderRadius: sizes.radius,
            backgroundColor: look.background,
            borderColor: look.border,
            borderWidth: sizes.borderWidth,
            paddingHorizontal: sizes.padX,
            gap: showSearchIcon ? sizes.searchGap : sizes.iconGap,
          },
        ]}
      >
        {showSearchIcon && <AppIcon name="magnifier" color={delivery ? colors.primary : sizes.iconColor} size={sizes.icon} />}
        <Text numberOfLines={1} style={[styles.value, { fontSize: sizes.text, color: picked ? look.text : sizes.placeholderColor }]}>
          {picked?.label ?? placeholder}
        </Text>
        <AppIcon name={delivery ? 'altArrowDown' : 'chevronDown'} color={sizes.chevronColor} size={sizes.icon} />
      </Pressable>

      {props.multiple && props.value.length > 0 && (
        <View
          style={[
            styles.picks,
            // 2026-12-11: Figma 1:14793 puts the pills 16 under the field on the tablet.
            { gap: sizes.gap, marginTop: deliveryTablet ? fromFigma(deliveryUi.picksTop) : delivery ? sizes.gap : spacing.sm },
            delivery && styles.picksWrap,
          ]}
        >
          {props.value.map((value) => {
            const pick = controlLook({ selected: true, disabled }, sizes.skin);
            if (delivery) {
              // Figma 1:14749: a pill (full radius, 52 high, 1.6 indigo border, #F0EDFF) with a leading check and no
              // remove icon: tapping the pill takes the value out again.
              return (
                <Pressable
                  key={value}
                  testID={testID ? `${testID}-remove-${value}` : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.a11y.remove', { label: labelOf(value) })}
                  accessibilityState={{ disabled: !!disabled || !!readOnly }}
                  disabled={disabled || readOnly}
                  onPress={() => props.onChange(removeValue(props.value, value))}
                  style={[
                    styles.pill,
                    {
                      height: pillHeight,
                      borderRadius: radii.pill,
                      backgroundColor: pick.background,
                      borderColor: pick.border,
                      borderWidth: sizes.isTablet ? fromFigmaExact(deliveryUi.pickBorder) : 1,
                      paddingHorizontal: sizes.isTablet ? fromFigma(deliveryUi.pickPadX) : spacing.md,
                      gap: sizes.isTablet ? fromFigma(deliveryUi.pickGap) : spacing.sm,
                    },
                  ]}
                >
                  <CheckIcon size={sizes.isTablet ? fromFigma(deliveryUi.pickIcon) : deliveryUi.pickIcon} color={pick.border} />
                  <Text style={[styles.pillText, { fontSize: sizes.isTablet ? fromFigma(deliveryUi.pickText) : sizes.text }]}>{labelOf(value)}</Text>
                </Pressable>
              );
            }
            return (
              <View key={value} style={[styles.pick, { minHeight: sizes.height, borderRadius: sizes.radius, backgroundColor: pick.background, borderColor: pick.border }]}>
                <Text style={[styles.pickText, { fontSize: sizes.text, color: pick.text }]}>{labelOf(value)}</Text>
                {!disabled && !readOnly && (
                  <Pressable
                    testID={testID ? `${testID}-remove-${value}` : undefined}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.a11y.remove', { label: labelOf(value) })}
                    hitSlop={spacing.sm}
                    onPress={() => props.onChange(removeValue(props.value, value))}
                    style={styles.remove}
                  >
                    <AppIcon name="close" color={pick.text} size={sizes.icon} />
                  </Pressable>
                )}
              </View>
            );
          })}
        </View>
      )}

      <Modal visible={open} transparent animationType="none" onRequestClose={close}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.a11y.close')} style={styles.backdrop} onPress={close} />
        {anchor && place && (
          <>
            <View
              style={[
                styles.search,
                {
                  left: anchor.x,
                  top: anchor.y,
                  width: anchor.width,
                  minHeight: anchor.height,
                  borderRadius: sizes.radius,
                  borderWidth: sizes.borderWidth,
                  borderColor: look.border,
                  paddingHorizontal: sizes.padX,
                  gap: sizes.searchGap,
                },
              ]}
            >
              <AppIcon name="magnifier" color={delivery ? colors.primary : sizes.iconColor} size={sizes.icon} />
              <TextInput
                testID={testID ? `${testID}-search` : undefined}
                accessibilityLabel={t('common.a11y.search', { label })}
                autoFocus
                value={query}
                onChangeText={setQuery}
                placeholder={placeholder}
                placeholderTextColor={sizes.placeholderColor}
                style={[styles.input, { fontSize: sizes.text }]}
              />
              <AppIcon name={delivery ? 'altArrowDown' : 'chevronDown'} color={sizes.chevronColor} size={sizes.icon} />
            </View>
            <View testID={testID ? `${testID}-card` : undefined} style={[
                styles.card,
                {
                  left: anchor.x,
                  top: place.top,
                  width: anchor.width,
                  maxHeight: place.maxHeight,
                  borderRadius: sizes.radius,
                  borderWidth: sizes.borderWidth,
                },
                delivery && { paddingHorizontal: sizes.isTablet ? fromFigma(deliveryUi.listPadX) : spacing.md },
                // 2026-12-11: Figma pads the list 18 top and bottom; the first and last rows already give 16 of it.
                deliveryTablet && { paddingVertical: fromFigma(deliveryUi.listPadY - deliveryUi.listRowPadY) },
              ]}
            >
              <ScrollView keyboardShouldPersistTaps="handled">
                {listed.length === 0 && (
                  <Text style={[styles.empty, { fontSize: sizes.text }]}>{t('common.noResults')}</Text>
                )}
                {listed.map((option, index) => {
                  const selected = selectedValues.includes(option.value);
                  const row = controlLook({ selected }, sizes.skin);
                  const textColor = selected ? row.text : look.text;
                  return (
                    <Pressable
                      key={`${option.value}-${index}`}
                      testID={testID ? `${testID}-option-${option.value}` : undefined}
                      accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
                      accessibilityLabel={option.label}
                      accessibilityState={props.multiple ? { checked: selected } : { selected }}
                      onPress={() => choose(option.value)}
                      style={[
                        styles.option,
                        index < listed.length - 1 && styles.divider,
                        delivery && index < listed.length - 1 && { borderBottomColor: colors.deliveryListSeparator },
                        delivery && styles.optionDelivery,
                        {
                          minHeight: rowHeight,
                          backgroundColor: !delivery && selected ? row.background : colors.white,
                          gap: delivery && props.multiple ? (sizes.isTablet ? fromFigma(deliveryUi.listIconGap) : spacing.sm) : spacing.sm,
                        },
                      ]}
                    >
                      {/* Figma 1:15032: the check square leads every row of the multi list; ticked once picked. */}
                      {delivery && props.multiple && (
                        <AppIcon
                          name={selected ? 'checkSquare' : 'squareOutline'}
                          color={selected ? row.text : colors.deliveryCheckSquare}
                          size={sizes.isTablet ? fromFigma(deliveryUi.listIcon) : sizes.icon}
                        />
                      )}
                      <Text style={[styles.optionText, { fontSize: sizes.text, color: textColor }]}>{option.label}</Text>
                      {selected && !(delivery && props.multiple) && (
                        <AppIcon name={props.multiple ? 'checkSquare' : 'check'} color={row.text} size={sizes.icon} />
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </>
        )}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  value: {
    flex: 1,
  },
  picks: {
    marginTop: spacing.sm,
  },
  picksWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  pick: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  pickText: {
    flex: 1,
  },
  remove: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.dialogOverlay,
  },
  search: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  input: {
    flex: 1,
    color: colors.primaryTextFigma,
    padding: 0,
  },
  card: {
    position: 'absolute',
    borderColor: colors.borderFigma,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  // The rows carry the card's side padding in the delivery look (the card draws it), so the separator runs full width.
  optionDelivery: {
    paddingHorizontal: 0,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillText: {
    color: colors.deliveryPickText,
    fontWeight: '700',
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.headerDividerFigma,
  },
  optionText: {
    flex: 1,
  },
  empty: {
    padding: spacing.md,
    color: colors.placeholder,
  },
});
