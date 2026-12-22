import { formatDayShortMonthYear } from '../../utils/date-format';
import type { ConfigKeyStatus } from '../../types/admin-config.types';

/**
 * The publish state as a small chip: Published, or Unpublished changes /
 * Not published yet in the same style.
 */
export function SectionStatusChipComponent({
  status,
}: {
  status: ConfigKeyStatus;
}) {
  const { published, lastPublish } = status;
  const chip = !lastPublish
    ? { text: 'Not published yet', className: 'bg-[#F2F2F5] text-[#757889]' }
    : published
      ? { text: 'Published', className: 'bg-[#E5F8F0] text-[#007850]' }
      : {
          text: 'Unpublished changes',
          className: 'bg-[#FFF4E0] text-[#A15C00]',
        };

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-none font-semibold ${chip.className}`}
    >
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full bg-current"
      />
      {chip.text}
    </span>
  );
}

/**
 * A section's publish state, as the design's card shows it: the chip, then
 * "Version 3 on 28 Oct 2026 by Sakshi Patil" once it has been published.
 */
export function SectionStatusComponent({
  status,
}: {
  status: ConfigKeyStatus | undefined;
}) {
  if (!status) return null;
  const { lastPublish } = status;

  return (
    <div className="flex flex-col items-start gap-2">
      <SectionStatusChipComponent status={status} />
      {lastPublish && (
        <span className="text-xs text-[#757989]">
          Version {lastPublish.version} on{' '}
          {formatDayShortMonthYear(lastPublish.publishedAt, { comma: false })}
          {lastPublish.publishedBy && ` by ${lastPublish.publishedBy}`}
        </span>
      )}
    </div>
  );
}
