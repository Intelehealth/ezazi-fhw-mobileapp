import React, { useRef, useState } from 'react';
import { FlatList, Keyboard, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '@/navigation/types';
import { dimens } from '@/core/config/theme';
import { ScreenLayout } from '@/core/ui/ScreenLayout';
import { useResponsive } from '@/core/ui/hooks/useResponsive';
import type { PatientListItem, SearchPatientTab } from '../domain/searchPatient.types';
import { PatientListPage } from '../components/PatientListPage';
import { SearchPatientHeader } from '../components/SearchPatientHeader';
import { SearchPatientTabs } from '../components/SearchPatientTabs';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SearchPatient'>;

/** One pager page per tab, in the order the tabs row draws them. */
const PAGES: readonly SearchPatientTab[] = ['OngoingVisits', 'AllPatients'];

/** Module level, so the empty list is the same array every render. */
const EMPTY_ROWS: PatientListItem[] = [];

/** Search Patient: a header for now. The tabs and both live lists come in later points. */
export const SearchPatientScreen: React.FC = () => {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const { isTablet, scale } = useResponsive();
  const { bottom: bottomInset } = useSafeAreaInsets();

  // The list owns the bottom space (inset included), so the last card scrolls clear.
  const listBottomPadding =
    (isTablet ? scale(dimens.patientListGap.tablet) : dimens.patientListGap.phone) + bottomInset;

  const [tab, setTab] = useState<SearchPatientTab>('OngoingVisits');

  // Each page is sized from the pager's own measured box, so `pagingEnabled`
  // snaps exactly one page at a time. RecyclerView + PagerSnapHelper, with no
  // native package.
  const [page, setPage] = useState({ width: 0, height: 0 });
  const pagerRef = useRef<FlatList<SearchPatientTab>>(null);

  // Screen-only search text, one per tab. Not a form (no submit, no
  // validation), not clinical data.
  const [ongoingQuery, setOngoingQuery] = useState('');
  const [allQuery, setAllQuery] = useState('');

  // A tap moves the same one piece of state a swipe moves, and takes the pager
  // with it. The keyboard goes first: each page has its own box, and a box left
  // focused on the page being left would keep taking the typing off screen.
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

      {/* Both counts are 0 until the live lists are wired. */}
      <SearchPatientTabs
        active={tab}
        onSelect={selectTab}
        ongoingVisitsLabel={t('patientSearch.tabs.ongoingVisits', { count: 0 })}
        allPatientsLabel={t('patientSearch.tabs.allPatients', { count: 0 })}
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
        // After the pages resize (split screen, rotation), put the pager back
        // on the current tab. onLayout is too early: the pages still have the
        // old width then, so the offset would be capped short.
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
              rows={EMPTY_ROWS}
              query={item === 'OngoingVisits' ? ongoingQuery : allQuery}
              onQueryChange={item === 'OngoingVisits' ? setOngoingQuery : setAllQuery}
              onOpenPatient={() => undefined}
              contentBottomPadding={listBottomPadding}
            />
          </View>
        )}
      />
    </ScreenLayout>
  );
};
