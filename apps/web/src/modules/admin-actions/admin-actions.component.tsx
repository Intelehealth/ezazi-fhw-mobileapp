import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import searchIcon from '../../assets/svgs/search-icon.svg';
import { SectionCardComponent } from '../../components/admin-actions/section-card.component';
import { useConfigStatus } from '../../hooks/queries/useAdminConfig';
import { adminSectionPath } from '../../routes/paths';
import { ADMIN_SECTIONS } from './admin-sections';

/**
 * The Admin Actions landing page: a search box and one card per section, each
 * with its publish state (GET /api/config/status).
 */
export function AdminActionsComponent() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { data: status, isError } = useConfigStatus();

  const term = search.trim().toLowerCase();
  const sections = ADMIN_SECTIONS.filter(
    section =>
      !term ||
      section.title.toLowerCase().includes(term) ||
      section.description.toLowerCase().includes(term)
  );

  return (
    <section className="rounded-xl bg-white p-6 shadow-[0_0_24px_rgba(69,0,148,0.08)]">
      <label className="mb-6 flex h-10 w-full max-w-[216px] items-center gap-2 rounded-md border border-[#EFE2FD] px-3">
        <img src={searchIcon} alt="" className="h-4 w-4 shrink-0" />
        <input
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search here"
          aria-label="Search sections"
          className="w-full text-xs text-[#18171B] outline-none placeholder:text-[#A5A7A8]"
        />
      </label>

      {isError && (
        <p role="alert" className="mb-3 text-sm text-[#C4122F]">
          Couldn't load the publish status. The sections can still be modified.
        </p>
      )}

      {sections.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#7F7B92]">
          No section matches "{search.trim()}".
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {sections.map(section => (
            <SectionCardComponent
              key={section.id}
              title={section.title}
              description={section.description}
              icon={section.icon}
              status={status?.keys.find(key => key.key === section.configKey)}
              available={section.kind === 'fields'}
              onModify={() => navigate(adminSectionPath(section.id))}
            />
          ))}
        </div>
      )}
    </section>
  );
}
