interface CheckBoxComponentProps {
  checked: boolean;
  disabled?: boolean;
  /** The accessible name, e.g. "Mandatory: First name". */
  label: string;
  onChange: (checked: boolean) => void;
}

/**
 * The design's table checkbox: a 20px square with 4px corners, white with a grey
 * border when off, solid green with a white tick when on, and solid grey
 * (a white tick when on) when it cannot be changed. A real checkbox sits
 * over it, unseen, so it keeps the keyboard and screen reader behaviour.
 */
export function CheckBoxComponent({
  checked,
  disabled = false,
  label,
  onChange,
}: CheckBoxComponentProps) {
  const box = disabled
    ? 'border-[#DEDDE3] bg-[#DEDDE3]'
    : checked
      ? 'border-[#0FB872] bg-[#0FB872]'
      : 'border-[#D5D3DE] bg-white';

  return (
    <span className="relative inline-flex h-5 w-5 align-middle has-[:focus-visible]:rounded has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#450094]/40">
      <span
        aria-hidden="true"
        className={`pointer-events-none h-full w-full rounded border-[1.5px] ${box}`}
      />
      {checked && (
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="pointer-events-none absolute inset-0 h-full w-full text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.78}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* The design's tick: 13.5 x 9.42, 3.42px from the left, 5.25px from the top. */}
          <path d="M3.42 10.1 8.1 14.67 16.92 5.25" />
        </svg>
      )}
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={event => onChange(event.target.checked)}
        className="absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
      />
    </span>
  );
}
