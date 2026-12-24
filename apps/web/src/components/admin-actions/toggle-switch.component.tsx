interface ToggleSwitchComponentProps {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}

/**
 * The table's Active switch: a button with role="switch". On is the brand
 * purple; a switch that cannot be changed shows its state in a lighter
 * purple (or grey when off), as the design does.
 */
export function ToggleSwitchComponent({
  checked,
  disabled = false,
  label,
  onChange,
}: ToggleSwitchComponentProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed ${
        checked
          ? disabled
            ? 'bg-[#A48BD6]'
            : 'bg-[#450094]'
          : disabled
            ? 'bg-[#ECEAF2]'
            : 'bg-[#D9D6E5]'
      }`}
    >
      <span
        aria-hidden="true"
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-[18px]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}
