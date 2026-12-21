import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import dividerIcon from '../../assets/svgs/breadcrumb-divider.svg';
import type { Breadcrumb } from '../../routes/breadcrumbs';

interface BreadcrumbComponentProps {
  crumbs: Breadcrumb[];
  /** The Admin Actions header's small trail above the page title (12px). */
  compact?: boolean;
}

/*
 * main-container.component.html's `<nav aria-label="breadcrumb">`: every
 * crumb but the last links back to its page, the last is the current page.
 * Styled as main-container.component.scss's `.breadcrumb` — 16px DM Sans,
 * links #7F7B92, the current page #1B163A — with styles.scss's chevron
 * `$breadcrumb-divider` between crumbs, 8px either side (Bootstrap's
 * `.breadcrumb-item` padding). Renders nothing without crumbs.
 */
export function BreadcrumbComponent({
  crumbs,
  compact = false,
}: BreadcrumbComponentProps) {
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="breadcrumb">
      <ol
        className={`m-0 flex list-none flex-wrap items-center p-0 font-['DM_Sans'] leading-[150%] text-[#1B163A] ${
          compact ? 'text-xs' : 'text-base'
        }`}
      >
        {crumbs.map((crumb, index) => {
          const isCurrent = index === crumbs.length - 1;
          return (
            <Fragment key={crumb.url}>
              {index > 0 && (
                <li aria-hidden="true" className="mx-2 flex items-center">
                  <img
                    src={dividerIcon}
                    alt=""
                    width={compact ? 5 : 8}
                    height={compact ? 9 : 14}
                  />
                </li>
              )}
              <li>
                {isCurrent ? (
                  <span aria-current="page">{crumb.label}</span>
                ) : (
                  <Link to={crumb.url} className="text-[#7F7B92] no-underline">
                    {crumb.label}
                  </Link>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
