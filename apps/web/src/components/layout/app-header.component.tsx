import { Link, matchPath, useLocation } from 'react-router-dom';
import userIcon from '../../assets/svgs/user.svg';
import { useIsNurse } from '../../hooks/useIsNurse';
import { buildBreadcrumbs } from '../../routes/breadcrumbs';
import { ROUTES } from '../../routes/paths';
import { BreadcrumbComponent } from './breadcrumb.component';
import { PatientSearchComponent } from './patient-search.component';

interface AppHeaderComponentProps {
  userName: string;
  avatarUrl?: string;
}

/**
 * Ports main-container.component.html's sticky top bar — on the left the
 * "Search by patient name or ID" box on the Dashboard, the breadcrumb on
 * every other page; on the right the "Hello, {name} 👋" greeting. As in
 * Angular, where only the Dashboard sets a page title (the search bar) and
 * every untitled page shows its breadcrumb instead. The search box is live
 * (see patient-search.component.tsx). The Angular notification bell is left
 * out until this app has the notification service its menu depends on.
 */
export function AppHeaderComponent({
  userName,
  avatarUrl,
}: AppHeaderComponentProps) {
  const isNurse = useIsNurse();
  const { pathname } = useLocation();
  const isDashboard = matchPath(ROUTES.DASHBOARD, pathname) !== null;

  return (
    // px-5 matches dashboard-layout.component.tsx's content wrapper
    // (`p-5`) so the search box's left edge lines up with the Priority
    // cases chip below it, instead of the p-4 this had before leaving it
    // 4px further left than the content underneath.
    <nav className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white px-10 py-4">
      {/* Nurses don't get the global patient search (the Angular header only
          renders it on the doctor Dashboard page). */}
      {isDashboard ? (
        !isNurse && <PatientSearchComponent />
      ) : (
        <BreadcrumbComponent crumbs={buildBreadcrumbs(pathname)} />
      )}

      <div className="ml-auto flex shrink-0 items-center gap-3">
        {/* Ports main-container.component.html's greeting-links-to-profile
            behavior — the avatar + "Hello, {name}" both route to My Profile,
            same destination as the sidebar's own profile row. */}
        <Link to={ROUTES.DASHBOARD_PROFILE} className="flex items-center gap-3">
          <img
            src={avatarUrl ?? userIcon}
            onError={e => {
              e.currentTarget.src = userIcon;
            }}
            alt=""
            className="h-11 w-11 rounded-full object-cover"
          />
          <h6 className="mb-0 text-base font-bold whitespace-nowrap">
            Hello, {userName} 👋
          </h6>
        </Link>
      </div>
    </nav>
  );
}
