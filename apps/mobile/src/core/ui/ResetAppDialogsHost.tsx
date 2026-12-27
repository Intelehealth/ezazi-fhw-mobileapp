import React from 'react';
import { useResetAppStore } from '@/core/session/resetApp.store';
import { ResetAppDialogs } from './ResetAppDialogs';

/**
 * The Reset app dialogs, mounted ONCE, in RootNavigator next to LowBatteryDialog. They
 * follow one shared store status, and screens in the stack stay mounted, so a copy in
 * each app bar would draw one dialog per open screen. The menu's row only starts the store.
 */
export const ResetAppDialogsHost: React.FC = () => {
  const status = useResetAppStore((s) => s.status);
  const confirmReset = useResetAppStore((s) => s.confirmReset);
  const dismiss = useResetAppStore((s) => s.dismiss);

  return (
    <ResetAppDialogs status={status} onConfirm={() => void confirmReset()} onDismiss={dismiss} />
  );
};
