import lockIcon from '../../assets/svgs/admin/icon-lock.svg';
import { formatDayShortMonthYear } from '../../utils/date-format';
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
    <input
      type="checkbox"
      checked={value}
      disabled={!row.canToggle[flag]}
      aria-label={`${label}: ${row.title}`}
      onChange={event => onToggle(row, flag, event.target.checked)}
      className="h-4 w-4 cursor-pointer accent-[#0FB872] disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
}

/**
 * The design's field table: Sr. No., Field Title (type below, Locked /
 * Follows chips), Platform, Last Updated, Mandatory, Edit, Active. Locked and
 * child fields show their state with the control disabled. Clicking a title
 * opens the rename popup.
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
          <th className="px-3 py-2">Sr. No.</th>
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
            className={index % 2 === 0 ? 'bg-[#F7F5FC]' : 'bg-white'}
          >
            <td className="rounded-l-lg px-3 py-3 text-[#1B163A]">
              {row.number}
            </td>
            <td className="px-3 py-3">
              <button
                type="button"
                onClick={() => onRename(row)}
                aria-label={`Rename ${row.title}`}
                className="cursor-pointer text-left font-semibold text-[#1B163A] hover:underline"
              >
                {row.title}
              </button>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#7F7B92]">
                <span>{row.typeLabel}</span>
                {row.isLocked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE8FF] px-2 py-0.5 font-semibold text-[#450094]">
                    <img src={lockIcon} alt="" className="h-3 w-3" />
                    Locked
                  </span>
                )}
                {row.parentTitle && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F2F2F5] px-2 py-0.5 text-[#5E5A73]">
                    🔗 Follows {row.parentTitle}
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
