import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DELIVERY_FIELD_ID as F, getDeliveryField } from '@ezazi/clinical-rules';
import type { DeliveryFieldId } from '@ezazi/clinical-rules';

import { colors, spacing } from '@/core/config/theme';
import { ControlTextInput } from '@/core/ui/ControlTextInput';
import { DateField } from '@/core/ui/DateField';
import { FormField } from '@/core/ui/FormField';
import { NumberChipGrid } from '@/core/ui/NumberChipGrid';
import { SearchableDropdown } from '@/core/ui/SearchableDropdown';
import { SegmentedChoice } from '@/core/ui/SegmentedChoice';
import { Text } from '@/core/ui/Text';
import { TimeField } from '@/core/ui/TimeField';
import { useResponsive } from '@/core/ui/hooks/useResponsive';

import { DELIVERY_CONTROL, DELIVERY_SEARCH_ICON } from '../domain/deliveryControls';
import { deliveryOptions } from '../domain/deliveryOptions';
import type { DeliveryFormViewModel } from '../stores/useDeliveryFormViewModel';
import { DELIVERY_TEST_IDS } from '../testIds';

interface DeliveryFieldProps {
  id: DeliveryFieldId;
  form: DeliveryFormViewModel;
  style?: React.ComponentProps<typeof FormField>['style'];
}

/**
 * One input of the delivery form, drawn by the control its kind needs (`DELIVERY_CONTROL`). What the input is, its
 * options and its rules are the package's; the label, the options that are on and the date limits are the admin's
 * (config). The component holds no state: the answer and its error come from the ViewModel.
 */
export const DeliveryField: React.FC<DeliveryFieldProps> = ({ id, form, style }) => {
  const { t, i18n } = useTranslation();
  const { fs } = useResponsive();
  const definition = getDeliveryField(id);
  const view = form.field(id);
  const control = DELIVERY_CONTROL[id];
  const label = view.labelOverride ?? t(definition.labelKey, { defaultValue: definition.androidLabel });
  const placeholder = t(`delivery.placeholder.${id}`, { defaultValue: '' });
  const error = form.error(id);
  const warning = form.warning(id);
  const testID = DELIVERY_TEST_IDS.field(id);
  const options = deliveryOptions(id, view, i18n.language, t);
  const value = form.value(id);
  const text = typeof value === 'string' ? value : '';
  const list = Array.isArray(value) ? value : [];
  const hasError = !!error;
  const readOnly = !view.editable || form.locked(id); // locked: Edit of a saved delivery (LOCKED_IN_EDIT)

  const control_ = (() => {
    switch (control) {
      case 'date': {
        const { minDate, maxDate } = form.dateLimits(id);
        return (
          <DateField
            label={label}
            value={text || null}
            onChange={(iso) => form.setValue(id, iso)}
            placeholder={placeholder}
            minDate={minDate}
            maxDate={maxDate}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      }
      case 'time':
        return (
          <TimeField
            label={label}
            value={text || null}
            onChange={(time) => form.setValue(id, time)}
            placeholder={placeholder}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      case 'dropdown':
        return (
          <SearchableDropdown
            label={label}
            options={options}
            value={text || null}
            onChange={(picked) => form.setValue(id, picked)}
            placeholder={placeholder}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      case 'multiDropdown':
        return (
          <SearchableDropdown
            multiple
            label={label}
            options={options}
            value={list}
            onChange={(picked) => form.setValue(id, picked)}
            exclusiveValue={definition.input.kind === 'multiSelect' ? definition.input.exclusiveValue : undefined}
            placeholder={placeholder}
            showSearchIcon={DELIVERY_SEARCH_ICON.has(id)}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      case 'apgar':
        return (
          <NumberChipGrid
            options={options}
            value={text || null}
            onChange={(picked) => form.setValue(id, picked)}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      case 'chips':
        return (
          <SegmentedChoice
            layout={id === F.PERINEAL_TEAR_DEGREE ? 'fill' : 'fixed'}
            options={options}
            value={text || null}
            onChange={(picked) => form.setValue(id, picked)}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      case 'weight':
        return (
          <ControlTextInput
            label={label}
            value={text}
            onChangeText={(typed) => form.setValue(id, typed)}
            placeholder={placeholder}
            keyboardType="number-pad"
            maxLength={definition.input.kind === 'integerText' ? definition.input.limits.maxDigits : undefined}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
      case 'text':
        return (
          <ControlTextInput
            label={label}
            value={text}
            onChangeText={(typed) => form.setValue(id, typed)}
            placeholder={placeholder}
            maxLength={view.validation?.maxLength ?? undefined}
            error={hasError}
            readOnly={readOnly}
            testID={testID}
          />
        );
    }
  })();

  return (
    <FormField label={label} error={error} style={style}>
      {control_}
      {!!warning && (
        <View accessible accessibilityRole="alert" style={styles.warning}>
          <Text style={[styles.warningText, { fontSize: fs('error') }]}>{warning}</Text>
        </View>
      )}
    </FormField>
  );
};

const styles = StyleSheet.create({
  warning: {
    marginTop: spacing.xs,
  },
  warningText: {
    color: colors.dialogWarningIcon,
  },
});
