import type { ReactNode } from 'react';
import { logout } from '../../actions/auth.actions';
import adminActionsIcon from '../../assets/svgs/admin/admin-actions.svg';
import { DashboardLayoutComponent } from '../../components/layout/dashboard-layout.component';
import { useProviderProfile } from '../../hooks/queries/useProviderProfile';
import { useAppDispatch, useAppSelector } from '../../store/hooks';

/**
 * The app shell around every Admin Actions screen. The landing page has the
 * design's "Admin Actions" title in the header; a section's page has only
 * the breadcrumb (Admin Actions / White Labelling), as other untitled pages
 * do. The header is the app's own: the avatar (the provider's photo, when
 * the account has a provider) and greeting link to My Profile.
 */
export function AdminPageLayoutComponent({
  withTitle = true,
  children,
}: {
  /** False on a section's page: the header shows the breadcrumb instead. */
  withTitle?: boolean;
  children: ReactNode;
}) {
  const user = useAppSelector(state => state.auth.user);
  const dispatch = useAppDispatch();
  /* Shares the ['provider-profile'] query with the other pages, for the header avatar. */
  const { data: providerProfile } = useProviderProfile();

  return (
    <DashboardLayoutComponent
      userName={user?.displayName ?? user?.username ?? 'unknown user'}
      avatarUrl={providerProfile?.profile.photoUrl ?? undefined}
      onLogout={() => dispatch(logout())}
      pageTitle={
        withTitle
          ? { icon: adminActionsIcon, text: 'Admin Actions' }
          : undefined
      }
    >
      {children}
    </DashboardLayoutComponent>
  );
}
