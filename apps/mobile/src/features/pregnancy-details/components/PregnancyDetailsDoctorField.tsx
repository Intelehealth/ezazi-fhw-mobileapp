import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { colors, dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { ProviderSummary } from '../stores/useFacilityDoctors';
import { AltArrowDownIcon } from './icons/AltArrowDownIcon';
import { MagnifierIcon } from './icons/MagnifierIcon';
import { PregnancyDetailsDoctorList } from './PregnancyDetailsDoctorList';
import { PregnancyDetailsPickerTrigger } from './PregnancyDetailsPickerTrigger';
import { pregnancyDetailsColors } from './pregnancyDetailsColors';

/**
 * A doctor field: the trigger box (magnifier, picked name or placeholder,
 * chevron, error) and the searchable list it opens. Holds only whether the
 * list is open; the form owns the pick.
 */
interface PregnancyDetailsDoctorFieldProps {
  label: string;
  optional?: boolean;
  listTitle: string;
  doctors: ProviderSummary[];
  /** The stored id half, or ''. */
  selectedUuid: string;
  /** Shown in the box; '' shows the placeholder. */
  selectedName: string;
  onSelect: (uuid: string, name: string) => void;
  /** Secondary only. */
  showNotApplicable?: boolean;
  /** True: a tap calls `onBlockedPress` and the list stays shut. */
  blocked?: boolean;
  onBlockedPress?: () => void;
  error?: string;
}

export const PregnancyDetailsDoctorField: React.FC<PregnancyDetailsDoctorFieldProps> = ({
  label,
  optional,
  listTitle,
  doctors,
  selectedUuid,
  selectedName,
  onSelect,
  showNotApplicable,
  blocked = false,
  onBlockedPress,
  error,
}) => {
  const { t } = useTranslation();
  const { isTablet, scale } = useResponsive();
  const [listVisible, setListVisible] = useState(false);

  const iconSize = isTablet
    ? scale(dimens.registrationFieldIcon.tablet)
    : dimens.registrationFieldIcon.phone; // Figma 24

  const open = () => {
    if (blocked) {
      onBlockedPress?.();
      return;
    }
    setListVisible(true);
  };

  const pick = (uuid: string, name: string) => {
    setListVisible(false);
    onSelect(uuid, name);
  };

  return (
    <>
      <PregnancyDetailsPickerTrigger
        label={label}
        optional={optional}
        value={selectedName}
        placeholder={t('pregnancyDetails.admission.doctorPlaceholder')}
        leftIcon={<MagnifierIcon size={iconSize} color={colors.primaryTextFigma} />}
        iconGap={9} // Figma 12 ÷ 1.3333
        rightSlot={
          <AltArrowDownIcon size={iconSize} color={pregnancyDetailsColors.doctorChevron} />
        }
        error={error}
        onPress={open}
      />
      <PregnancyDetailsDoctorList
        visible={listVisible}
        title={listTitle}
        doctors={doctors}
        selectedUuid={selectedUuid}
        showNotApplicable={showNotApplicable}
        onSelect={pick}
        onClose={() => setListVisible(false)}
      />
    </>
  );
};
