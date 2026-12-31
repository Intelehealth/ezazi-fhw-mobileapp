import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '@/navigation/types';
import { dimens } from '@/core/config/theme';
import { ScreenLayout } from '@/core/ui/ScreenLayout';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import { demoAll, demoOngoing } from '../domain/demoStates';
import { filterPatients } from '../domain/patientListFilter';
import type { PatientListItem, SearchPatientTab } from '../domain/searchPatient.types';
import { PatientListPage } from '../components/PatientListPage';
import { SearchPatientHeader } from '../components/SearchPatientHeader';
import { SearchPatientTabs } from '../components/SearchPatientTabs';
import { useSearchPatientLists } from '../stores/useSearchPatientLists';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SearchPatient'>;
type Route = RouteProp<RootStackParamList, 'SearchPatient'>;

/** One pager page per tab, in the order the tabs row draws them. */
const PAGES: readonly SearchPatientTab[] = ['OngoingVisits', 'AllPatients'];

/** Module level, so the empty list is the same array every render. */
const EMPTY_ROWS: PatientListItem[] = [];

/** Search Patient: two tabs, each with its own search box and a live list. */
export const SearchPatientScreen: React.FC = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { isTablet, scale } = useResponsive();
  const { bottom: bottomInset } = useSafeAreaInsets();

  // The list owns the bottom space (inset included), so the last card scrolls clear.
  const listBottomPadding =
    (isTablet ? scale(dimens.patientListGap.tablet) : dimens.patientListGap.phone) + bottomInset;

  // The tab the caller asked for (Home asks for Ongoing Visits); with none, Ongoing Visits.
  const startTab = useRoute<Route>().params?.tab ?? 'OngoingVisits';
  const [tab, setTab] = useState<SearchPatientTab>(startTab);

  // Both lists come live from one hook. While loading, both pages are blank, so
  // empty, no-match and loading look the same for now (TODO file).
  const lists = useSearchPatientLists();
  const ongoingRows = lists.status === 'ready' ? demoOngoing(lists.ongoing, lists.all) : EMPTY_ROWS;
  const allRows = lists.status === 'ready' ? demoAll(lists.all) : EMPTY_ROWS;

  // Pages are sized from the pager's measured box, so `pagingEnabled` snaps one
  // page at a time: RecyclerView + PagerSnapHelper, no native package.
  const [page, setPage] = useState({ width: 0, height: 0 });
  const pagerRef = useRef<FlatList<SearchPatientTab>>(null);

  // Screen-only search text, one per tab. Not a form (no submit, no
  // validation), not clinical data.
  const [ongoingQuery, setOngoingQuery] = useState('');
  const [allQuery, setAllQuery] = useState('');

  // Each tab filters its own list with its own text, through the one rule.
  const shownOngoing = useMemo(
    () => filterPatients(ongoingRows, ongoingQuery),
    [ongoingRows, ongoingQuery],
  );
  const shownAll = useMemo(() => filterPatients(allRows, allQuery), [allRows, allQuery]);

  // A tap moves the same state a swipe moves, and the pager with it. The keyboard
  // goes first, or the box on the page being left keeps taking the typing.
  const selectTab = (next: SearchPatientTab) => {
    Keyboard.dismiss();
    setTab(next);
    pagerRef.current?.scrollToOffset({
      offset: PAGES.indexOf(next) * page.width,
      animated: true,
    });
  };

  return (
    <ScreenLayout scroll={false} contentStyle={{ paddingBottom: 0 }}>
      <SearchPatientHeader
        title={t('patientSearch.title')}
        subtitle={t('patientSearch.subtitle')}
        onBack={() => navigation.goBack()}
        backAccessibilityLabel={t('common.a11y.goBack')}
      />

      {/* Each count is the rows that tab is showing, after its own search. */}
      <SearchPatientTabs
        active={tab}
        onSelect={selectTab}
        ongoingVisitsLabel={t('patientSearch.tabs.ongoingVisits', { count: shownOngoing.length })}
        allPatientsLabel={t('patientSearch.tabs.allPatients', { count: shownAll.length })}
        containerStyle={{ marginTop: isTablet ? scale(19.5) : 16 }}
      />

      <FlatList
        ref={pagerRef}
        testID="search-patient-pager"
        data={PAGES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(item) => item}
        style={{ flex: 1 }}
        onLayout={(e) =>
          setPage({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
        }
        // After a resize (split screen, rotation), back to the current tab. Not in
        // onLayout: the pages still have the old width there.
        onContentSizeChange={() =>
          pagerRef.current?.scrollToOffset({
            offset: PAGES.indexOf(tab) * page.width,
            animated: false,
          })
        }
        onMomentumScrollEnd={(e) => {
          const index = page.width > 0 ? Math.round(e.nativeEvent.contentOffset.x / page.width) : 0;
          setTab(PAGES[index] ?? 'OngoingVisits');
        }}
        renderItem={({ item }) => (
          <View style={page}>
            <PatientListPage
              rows={item === 'OngoingVisits' ? shownOngoing : shownAll}
              query={item === 'OngoingVisits' ? ongoingQuery : allQuery}
              onQueryChange={item === 'OngoingVisits' ? setOngoingQuery : setAllQuery}
              // `navigate` pushes a screen not on the stack (tripwire 6 is about
              // returning). The keyboard closes first, as on a tab tap.
              onOpenPatient={(patientUuid) => {
                Keyboard.dismiss();
                navigation.navigate('PatientProfile', { patientUuid });
              }}
              contentBottomPadding={listBottomPadding}
            />
          </View>
        )}
      />
    </ScreenLayout>
  );
};
