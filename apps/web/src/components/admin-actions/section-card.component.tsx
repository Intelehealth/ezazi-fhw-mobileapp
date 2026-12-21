import { SectionStatusComponent } from './section-status.component';
import type { ConfigKeyStatus } from '../../types/admin-config.types';

interface SectionCardComponentProps {
  title: string;
  description: string;
  icon: string;
  status: ConfigKeyStatus | undefined;
  /** false while the section's screen is not built yet: Modify is disabled. */
  available: boolean;
  onModify: () => void;
}

/**
 * One Admin Actions card, as the design draws it: the 48px icon beside the
 * title and description; below, the publish chip and version line on the
 * left and Modify on the right.
 */
export function SectionCardComponent({
  title,
  description,
  icon,
  status,
  available,
  onModify,
}: SectionCardComponentProps) {
  return (
    <article className="flex flex-col justify-between gap-5 rounded-lg border border-[#F0E6FC] bg-white p-4">
      <div className="flex items-start gap-3">
        <img src={icon} alt="" className="h-12 w-12 shrink-0" />
        <div className="min-w-0 pt-0.5">
          <h2 className="text-base leading-6 font-semibold text-[#18171B]">
            {title}
          </h2>
          <p className="mt-0.5 max-w-[300px] text-[13px] leading-[18px] text-[#757889]">
            {description}
          </p>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3">
        <SectionStatusComponent status={status} />
        <button
          type="button"
          onClick={onModify}
          disabled={!available}
          title={available ? undefined : 'Coming soon'}
          aria-label={`Modify ${title}`}
          className="h-[46px] min-w-[106px] shrink-0 cursor-pointer rounded-lg bg-[#450094] px-5 text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {available ? 'Modify' : 'Coming soon'}
        </button>
      </div>
    </article>
  );
}
