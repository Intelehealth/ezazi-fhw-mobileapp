import React, { useMemo, useState } from 'react';
import type { NativeStackHeaderProps, NativeStackNavigationOptions } from '@react-navigation/native-stack';

import { deliveryAppBar } from '@/navigation/screenOptions';

import { DeliveryDetailsScreen } from '../../DeliveryDetailsScreen';

type ScreenProps = React.ComponentProps<typeof DeliveryDetailsScreen>;

/**
 * The Delivery Details route as the native stack mounts it (MOBILE_STACK §3.1): the `deliveryAppBar` preset's header
 * above the screen, hidden while the screen's `navigation.setOptions` says `headerShown: false`. The header gets the
 * test's navigation, so its ✕ calls that `goBack`; `setOptions` calls are passed on to the test's mock too.
 */
export const DeliveryRoute: React.FC<ScreenProps> = ({ navigation, route }) => {
  const [options, setOptions] = useState<NativeStackNavigationOptions>(deliveryAppBar);
  const screenNavigation = useMemo(
    () =>
      ({
        ...navigation,
        setOptions: (next: Partial<NativeStackNavigationOptions>) => {
          (navigation as { setOptions?: (o: Partial<NativeStackNavigationOptions>) => void }).setOptions?.(next);
          setOptions((current) => ({ ...current, ...next }));
        },
      }) as ScreenProps['navigation'],
    [navigation],
  );
  const headerProps = { navigation, route, options, back: undefined } as unknown as NativeStackHeaderProps;
  return (
    <>
      {options.headerShown !== false && options.header?.(headerProps)}
      <DeliveryDetailsScreen navigation={screenNavigation} route={route} />
    </>
  );
};
