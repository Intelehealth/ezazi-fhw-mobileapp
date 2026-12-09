import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { dimens } from '@/core/config/theme';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { PatientListItem } from '../domain/searchPatient.types';
import { PatientListRow } from './PatientListRow';
import { SearchField } from './SearchField';

/**
 * ONE tab's page: its own search box above its own list of cards. The screen
 * draws this twice, once per pager page, so both tabs look and behave the same
 * and neither owns a copy of the layout.
 *
 * It holds NO state: the search text and the rows both arrive from the screen,
 * which is what lets each tab keep its own text while the pager swipes.
 *
 * NO `ListEmptyComponent`. Empty, no-match and loading are blank for now — the
 * TODO file carries them.
 */
interface PatientListPageProps {
  rows: PatientListItem[];
  query: string;
  onQueryChange: (text: string) => void;
  onOpenPatient: (patientUuid: string) => void;
  /** The list's bottom padding. The screen owns the number. */
  contentBottomPadding: number;
}

/**
 * Module level, not inside the component: declared inside, it would be a NEW
 * component type on every render, and the list would throw its rows away and
 * rebuild them each time.
 */
const ListGap: React.FC = () => {
  const { isTablet, scale } = useResponsive();

  return (
    <View
      style={{
        height: isTablet ? scale(dimens.patientListGap.tablet) : dimens.patientListGap.phone,
      }}
    />
  );
};

export const PatientListPage: React.FC<PatientListPageProps> = ({
  rows,
  query,
  onQueryChange,
  onOpenPatient,
  contentBottomPadding,
}) => {
  const { isTablet, scale } = useResponsive();

  const gap = isTablet ? scale(dimens.patientListGap.tablet) : dimens.patientListGap.phone;

  return (
    <View style={styles.page}>
      <SearchField
        value={query}
        onChangeText={onQueryChange}
        containerStyle={{ marginTop: gap }}
      />

      <FlatList
        data={rows}
        keyExtractor={(item) => item.uuid}
        ItemSeparatorComponent={ListGap}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={[styles.list, { marginTop: gap }]}
        contentContainerStyle={{ paddingBottom: contentBottomPadding }}
        renderItem={({ item }) => (
          <PatientListRow
            name={item.name}
            meta={item.meta}
            statusLine={item.statusLine}
            pill={item.pill}
            dueLine={item.dueLine}
            onPress={() => onOpenPatient(item.uuid)}
          />
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },

  list: {
    flex: 1,
  },
});
