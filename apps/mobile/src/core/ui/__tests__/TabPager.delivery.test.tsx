import '@/core/i18n';
import { ScrollView, Text, useWindowDimensions } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { ControlSkinProvider } from '../controlSkin';
import { TabPager } from '../TabPager';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const TABS = [
  { key: 'woman', label: 'Women Delivery Details' },
  { key: 'placenta', label: 'Placenta & Membrane Delivery' },
  { key: 'newborn', label: 'Newborn Details' },
];

const renderOn = (width: number, skin: 'delivery' | 'default') => {
  (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1340, scale: 1.333, fontScale: 1.3 });
  return render(
    <ControlSkinProvider value={skin}>
      <TabPager tabs={TABS} index={0} onIndexChange={jest.fn()}>
        {TABS.map((tab) => (
          <Text key={tab.key}>{tab.label} page</Text>
        ))}
      </TabPager>
    </ControlSkinProvider>,
  );
};

// 2026-12-14, device QA at font scale 1.3: the Stage 3 tab row clipped "Newborn Details" at the right edge.
describe('TabPager tab row on a tablet', () => {
  it('the Stage 3 (delivery) tabs sit in a horizontal scroll, so a large font scrolls instead of clipping', () => {
    renderOn(600, 'delivery');
    const tab = screen.getByRole('tab', { name: 'Newborn Details' });
    expect(screen.UNSAFE_queryAllByType(ScrollView).some((s) => s.props.horizontal && s.findAll((n) => n === tab).length > 0)).toBe(true);
  });

  it('the spread tablet tabs (Stage 1 capture) keep sharing the width, with no scroll', () => {
    renderOn(600, 'default');
    const tab = screen.getByRole('tab', { name: 'Newborn Details' });
    expect(screen.UNSAFE_queryAllByType(ScrollView).some((s) => s.props.horizontal && s.findAll((n) => n === tab).length > 0)).toBe(false);
  });
});
