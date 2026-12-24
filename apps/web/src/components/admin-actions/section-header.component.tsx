import type { ReactNode } from 'react';

interface SectionHeaderComponentProps {
  icon: string;
  title: string;
  /** Under the title: the publish state, or White Labelling's user manual link. */
  subtitle?: ReactNode;
  /** On the right: the Publish button. */
  action: ReactNode;
  /** A faint line under the header, as the field sections' design has. */
  divider?: boolean;
}

/** The top of an Admin Actions section's card: its icon and title, and Publish. */
export function SectionHeaderComponent({
  icon,
  title,
  subtitle,
  action,
  divider = false,
}: SectionHeaderComponentProps) {
  return (
    <header
      className={`mb-4 flex items-center justify-between gap-4 ${
        divider ? 'border-b border-[#EFE8FF] pb-4' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <img src={icon} alt="" className="h-10 w-10" />
        <div className="flex flex-col items-start">
          <h2 className="text-base font-bold text-[#1B163A]">{title}</h2>
          {subtitle}
        </div>
      </div>
      {action}
    </header>
  );
}
