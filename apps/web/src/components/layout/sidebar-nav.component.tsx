import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ConfirmDialogComponent } from '../common/confirm-dialog.component';
import { HelpTourComponent } from '../help-tour/help-tour.component';
import { useHelpTour } from '../../hooks/queries/useHelpTour';
import { clientConfig } from '../../config/clients';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useIsNurse } from '../../hooks/useIsNurse';
import { SIDEBAR_NAV_ITEMS } from '../../routes/nav-items';
import ezaziSmallLogo from '../../assets/ezazi/ezazi-sm-logo.svg';
import toggleExpandedIcon from '../../assets/icons/dashboard-icons/Vector.png';
import toggleCollapsedIcon from '../../assets/icons/dashboard-icons/Vector2.png';
import powerBlue from '../../assets/svgs/power-blue.svg';
import powerWhite from '../../assets/svgs/power-white.svg';

interface SidebarNavComponentProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onLogout: () => void;
}

/**
 * Ports main-container.component.html's `<mat-drawer>` sidebar — pink
 * `.menu-items-wrapper` panel, nav rows that swap a blue icon for a white
 * one on hover/active (`.i1`/`.i2` + `.nav-item-link.active` in the Angular
 * scss), and Log-out pinned to the bottom via `.nav-item:last-child`.
 */
export function SidebarNavComponent({
  collapsed,
  onToggleCollapsed,
  onLogout,
}: SidebarNavComponentProps) {
  const location = useLocation();
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const isNurse = useIsNurse();
  const isAdmin = useIsAdmin();
  /* A system administrator gets only the admin rows (the design: Admin Actions, then a Logout button). */
  const navItems = SIDEBAR_NAV_ITEMS.filter(
    item =>
      (isAdmin
        ? item.role === 'admin'
        : !item.role || item.role === (isNurse ? 'nurse' : 'doctor')) &&
      /* An action row (Help) only on its own page. */
      (!item.action || location.pathname === item.path)
  );
  const hasHelpRow = navItems.some(item => item.action === 'helpTour');
  const { data: tourSteps = [] } = useHelpTour({ enabled: hasHelpRow });
  const [touring, setTouring] = useState(false);

  return (
    <div
      className={`relative flex h-full flex-col rounded-xl bg-[#FFE9EF] ${
        collapsed ? 'w-[78px]' : 'w-[278px]'
      }`}
    >
      <div className="relative flex min-h-[121px] items-center justify-center p-4">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          // z-20: this pokes out of the sidebar into the header's column
          // (see dashboard-layout.component.tsx), and app-header.component.tsx's
          // `sticky ... z-10` nav was painting its opaque bg-white right over
          // it — invisible even though it was rendering and clickable.
          className="absolute top-1/2 -right-[17px] z-20 flex h-[34px] w-[34px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white shadow-[0_0_16px_rgba(46,30,145,0.32)]"
        >
          {/* main-container.component.ts's getUrl(): Vector.png (a left
              chevron) expanded, Vector2.png (right) collapsed — not a
              generic unicode arrow, so it was reading as a different glyph
              than the reference app's. */}
          <img
            src={collapsed ? toggleCollapsedIcon : toggleExpandedIcon}
            alt=""
            // Vector.png/Vector2.png are tiny 8x14 rasters — stretching them
            // into a forced square box (the earlier h-3 w-3) blurred the
            // thin chevron stroke into a bold-looking blob. Sized at their
            // native aspect ratio instead.
            width={8}
            height={14}
          />
        </button>
        {collapsed ? (
          <img src={ezaziSmallLogo} alt="" className="w-4/5" />
        ) : (
          <img
            src={clientConfig.assets.logo}
            alt={clientConfig.displayName}
            className="h-[60px]"
          />
        )}
      </div>

      <ul className="flex h-full flex-col overflow-auto px-4 pb-5">
        {navItems.map(item => {
          /* Admin Actions stays highlighted on its section pages too. */
          const isActive =
            location.pathname === item.path ||
            (item.role === 'admin' &&
              location.pathname.startsWith(`${item.path}/`));
          if (item.action === 'helpTour') {
            const hasTour = tourSteps.length > 0;
            return (
              <li key={item.action} className="mb-1 h-[52px] w-full">
                <button
                  type="button"
                  onClick={() => setTouring(true)}
                  disabled={!hasTour}
                  title={
                    hasTour ? undefined : 'No help tour has been published'
                  }
                  className={`group flex h-full w-full cursor-pointer items-center rounded-lg hover:bg-[#4B39B7] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent ${
                    collapsed ? 'justify-center px-2' : 'px-5'
                  }`}
                >
                  <img
                    src={item.iconDefault}
                    alt=""
                    className="block group-enabled:group-hover:hidden"
                  />
                  <img
                    src={item.iconActive}
                    alt=""
                    className="hidden group-enabled:group-hover:block"
                  />
                  {!collapsed && (
                    <span className="px-5 text-base font-bold text-[#2E1E91] group-enabled:group-hover:text-white">
                      {item.label}
                    </span>
                  )}
                </button>
              </li>
            );
          }
          return (
            <li key={item.path} className="mb-1 h-[52px] w-full">
              <Link
                to={item.path}
                className={`group flex h-full w-full cursor-pointer items-center rounded-lg ${
                  collapsed ? 'justify-center px-2' : 'px-5'
                } ${
                  /* The Admin Actions design's deeper purple for the administrator's sidebar. */
                  isAdmin
                    ? isActive
                      ? 'bg-[#450094]'
                      : 'hover:bg-[#450094]'
                    : isActive
                      ? 'bg-[#4B39B7]'
                      : 'hover:bg-[#4B39B7]'
                }`}
              >
                <img
                  src={item.iconDefault}
                  alt=""
                  className={isActive ? 'hidden' : 'block group-hover:hidden'}
                />
                <img
                  src={item.iconActive}
                  alt=""
                  className={isActive ? 'block' : 'hidden group-hover:block'}
                />
                {!collapsed && (
                  <span
                    className={`px-5 text-base font-bold ${
                      isActive
                        ? 'text-white'
                        : 'text-[#2E1E91] group-hover:text-white'
                    }`}
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            </li>
          );
        })}

        {isAdmin ? (
          /* The Admin Actions design: Logout as a filled button. */
          <li className="mt-auto h-[52px] w-full">
            <button
              type="button"
              onClick={() => setConfirmingLogout(true)}
              aria-label="Logout"
              className={`flex h-full w-full cursor-pointer items-center rounded-lg bg-[#450094] hover:opacity-90 ${
                collapsed ? 'justify-center px-2' : 'px-5'
              }`}
            >
              <img src={powerWhite} alt="" />
              {!collapsed && (
                <span className="px-5 text-base font-bold text-white">
                  Logout
                </span>
              )}
            </button>
          </li>
        ) : (
          <li className="mt-auto h-[52px] w-full border-t-2 border-[#EFE8FF]/48 pt-3">
            <button
              type="button"
              onClick={() => setConfirmingLogout(true)}
              className={`group flex h-full w-full cursor-pointer items-center rounded-lg hover:bg-[#4B39B7] ${
                collapsed ? 'justify-center px-2' : 'px-5'
              }`}
            >
              <img
                src={powerBlue}
                alt=""
                className="block group-hover:hidden"
              />
              <img
                src={powerWhite}
                alt=""
                className="hidden group-hover:block"
              />
              {!collapsed && (
                <span className="px-5 text-base font-bold text-[#2E1E91] group-hover:text-white">
                  Log-out
                </span>
              )}
            </button>
          </li>
        )}
      </ul>

      {/*
       * main-container.component.ts's logout(): asks first, and only a "Yes"
       * signs the user out (closing the dialog any other way stays put).
       */}
      {touring && (
        <HelpTourComponent
          steps={tourSteps}
          onClose={() => setTouring(false)}
        />
      )}

      {confirmingLogout && (
        <ConfirmDialogComponent
          message="Are you sure you want to logout?"
          cancelText="No"
          confirmText="Yes"
          onClose={confirmed => {
            setConfirmingLogout(false);
            if (confirmed) onLogout();
          }}
        />
      )}
    </div>
  );
}
