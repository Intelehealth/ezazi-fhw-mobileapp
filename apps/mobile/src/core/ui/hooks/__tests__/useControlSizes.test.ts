import React from 'react';
import { renderHook } from '@testing-library/react-native';
import { useWindowDimensions } from 'react-native';

import { dimens, fontSizes, spacing } from '@/core/config/theme';

import { ControlSkinProvider } from '../../controlSkin';
import { useControlSizes } from '../useControlSizes';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const onScreen = (width: number) => {
  (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1000, scale: 2, fontScale: 1 });
  return renderHook(() => useControlSizes()).result.current;
};

/** Capture-control sizes: theme tokens on a phone, Figma tab frames (251:556) on a tablet. */
describe('useControlSizes', () => {
  it('uses the phone theme tokens on a 360 dp phone', () => {
    expect(onScreen(360)).toMatchObject({
      isTablet: false,
      height: dimens.controlHeight,
      minWidth: dimens.controlMinWidth,
      gap: spacing.sm,
      radius: dimens.cornerRadius.phone,
      icon: dimens.headerNavIcon,
      text: fontSizes.controlText.phone,
      label: fontSizes.controlLabel.phone,
      tab: fontSizes.tabLabel.phone,
    });
  });

  it('turns the Figma sizes into dp at 0.75 on the 8.7" tablet (600 dp)', () => {
    expect(onScreen(600)).toMatchObject({
      isTablet: true,
      height: 54,
      minWidth: 113,
      gap: 6,
      radius: dimens.cornerRadius.tablet,
      icon: 21,
      text: 15,
      label: 12,
      tab: 11,
    });
  });

  it('draws the Figma sizes one to one on the 11" tablet (800 dp)', () => {
    expect(onScreen(800)).toMatchObject({
      isTablet: true,
      height: 72,
      minWidth: 150,
      gap: 8,
      icon: 28,
      text: 20,
      label: 16,
      tab: 15,
    });
  });

  describe('delivery skin (Stage 3 form, Figma 1:10963)', () => {
    const delivery = (width: number) => {
      (useWindowDimensions as jest.Mock).mockReturnValue({ width, height: 1000, scale: 2, fontScale: 1 });
      const wrapper = ({ children }: { children: React.ReactNode }) =>
        React.createElement(ControlSkinProvider, { value: 'delivery' }, children);
      return renderHook(() => useControlSizes(), { wrapper }).result.current;
    };

    it('draws the Figma values one to one on the 11" tablet', () => {
      expect(delivery(800)).toMatchObject({
        skin: 'delivery',
        height: 80,
        radius: 16,
        icon: 24,
        text: 18,
        label: 18,
        tab: 16,
        chipText: 20,
        minWidth: 151,
        padX: 18,
        placeholderColor: '#A1A1AA',
      });
      expect(delivery(800).borderWidth).toBeCloseTo(1.333, 2);
      expect(delivery(800).captionTracking).toBeCloseTo(0.84, 2);
    });

    it('keeps the type sizes exact on the 8.7" tablet instead of rounding them up (Figma 18 is 13.5 dp, not 14)', () => {
      const sizes = delivery(600);
      expect(sizes.label).toBeCloseTo(13.5, 5);
      expect(sizes.text).toBeCloseTo(13.5, 5);
      expect(sizes.chipText).toBeCloseTo(15, 5);
    });

    it('keeps list rows at 48 dp or more on the 8.7" tablet and at the Figma 54 on the 11" tablet', () => {
      expect(delivery(600).rowHeight).toBeGreaterThanOrEqual(48);
      expect(delivery(800).rowHeight).toBe(54);
    });

    it('keeps a 48 dp touch target on the phone and the default skin elsewhere', () => {
      expect(delivery(360)).toMatchObject({ skin: 'delivery', height: 48, chipHeight: 48, borderWidth: 1 });
      expect(onScreen(800).skin).toBe('default');
    });
  });
});
