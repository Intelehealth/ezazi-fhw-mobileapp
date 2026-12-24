import srNoIcon from '../../assets/svgs/sr_no.svg';
import { formatDayShortMonthYear } from '../../utils/date-format';
import { CheckBoxComponent } from './check-box.component';
import { ToggleSwitchComponent } from './toggle-switch.component';
import type { AdminFieldRow, FieldFlag } from '../../types/admin-config.types';

interface FieldTableComponentProps {
  rows: AdminFieldRow[];
  onToggle: (row: AdminFieldRow, flag: FieldFlag, value: boolean) => void;
  onRename: (row: AdminFieldRow) => void;
}

function FlagCheckbox({
  row,
  flag,
  label,
  onToggle,
}: {
  row: AdminFieldRow;
  flag: 'isMandatory' | 'isEditable';
  label: string;
  onToggle: FieldTableComponentProps['onToggle'];
}) {
  const value = row[flag];
  if (value === null) {
    return (
      <span className="text-[#B9B5CC]" title="Not applicable">
        –
      </span>
    );
  }
  return (
    <CheckBoxComponent
      checked={value}
      /* A field switched off (Active) is not asked, so neither setting applies. */
      disabled={!row.canToggle[flag] || !row.isEnabled}
      label={`${label}: ${row.title}`}
      onChange={checked => onToggle(row, flag, checked)}
    />
  );
}

/**
 * The design's field table: Sr. No., Field Title (type below, Locked /
 * Follows chips), Platform, Last Updated, Mandatory, Edit, Active. Locked and
 * child fields show their state with the control disabled, and so do the
 * Mandatory and Edit checkboxes of a field switched off. Clicking a title
 * opens the rename popup. The dots before Sr. No. are the design's drag
 * handle, shown only (rows can't be reordered yet); the number lines up under
 * the first tab's label (8px strip padding + 24px tab padding).
 */
export function FieldTableComponent({
  rows,
  onToggle,
  onRename,
}: FieldTableComponentProps) {
  return (
    <table className="w-full border-separate border-spacing-y-1 text-sm">
      <thead>
        <tr className="text-left text-xs font-semibold text-[#7F7B92]">
          <th className="py-2 pr-3 pl-8">Sr. No.</th>
          <th className="px-3 py-2">Field Title</th>
          <th className="px-3 py-2 text-center">Platform</th>
          <th className="px-3 py-2 text-center">Last Updated</th>
          <th className="px-3 py-2 text-center">Mandatory Field</th>
          <th className="px-3 py-2 text-center">Edit</th>
          <th className="px-3 py-2 text-center">Active</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr
            key={row.id}
            className={index % 2 === 0 ? 'bg-[#F7F7FA]' : 'bg-white'}
          >
            <td className="rounded-l-lg py-3 pr-3 pl-2 text-[#1B163A]">
              <span className="flex items-center">
                <img src={srNoIcon} alt="" className="h-6 w-6" />
                {row.number}
              </span>
            </td>
            <td className="px-3 py-3">
              <button
                type="button"
                onClick={() => onRename(row)}
                aria-label={`Rename ${row.title}`}
                className="cursor-pointer text-left font-medium text-[#1B163A] hover:underline"
              >
                {row.title}
              </button>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#7F7B92]">
                <span>{row.typeLabel}</span>
                {row.isLocked && (
                  <span className="inline-flex h-7 items-center gap-1 rounded-full bg-[#F5F1FF] px-[9px] text-xs leading-none font-normal text-[#2E1E91]">
                    {/* The design's lock: 13 x 12, a 1px line, a narrow shackle. */}
                    <svg
                      viewBox="0 0 13 12"
                      aria-hidden="true"
                      className="h-3 w-[13px]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1}
                    >
                      <rect x="0.5" y="4.5" width="12" height="7" rx="1.5" />
                      <path d="M3.5 4.5V3a3 3 0 0 1 6 0v1.5" />
                    </svg>
                    Locked
                  </span>
                )}
                {row.parentTitle && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F2F5] px-2 py-0.5 text-[#5E5A73]">
                    <svg
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="h-3 w-3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
                    </svg>
                    Follows {row.parentTitle}
                  </span>
                )}
              </div>
            </td>
            <td className="px-3 py-3 text-center text-[#1B163A]">
              {row.platform ?? '–'}
            </td>
            <td className="px-3 py-3 text-center text-[#1B163A]">
              {formatDayShortMonthYear(row.updatedAt) ?? '–'}
            </td>
            <td className="px-3 py-3 text-center">
              <FlagCheckbox
                row={row}
                flag="isMandatory"
                label="Mandatory"
                onToggle={onToggle}
              />
            </td>
            <td className="px-3 py-3 text-center">
              <FlagCheckbox
                row={row}
                flag="isEditable"
                label="Editable"
                onToggle={onToggle}
              />
            </td>
            <td className="rounded-r-lg px-3 py-3 text-center">
              <ToggleSwitchComponent
                checked={row.isEnabled}
                disabled={!row.canToggle.isEnabled}
                label={`Active: ${row.title}`}
                onChange={checked => onToggle(row, 'isEnabled', checked)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
