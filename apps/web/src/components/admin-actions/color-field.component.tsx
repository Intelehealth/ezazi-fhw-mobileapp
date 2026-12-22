import { useId } from 'react';
import alertIcon from '../../assets/svgs/admin/alert-circle-red.svg';
import checkIcon from '../../assets/svgs/admin/check-circle-green.svg';
import {
  AA_CONTRAST,
  contrastWithWhite,
  HEX_COLOR,
} from '../../utils/theme-config';

interface ColorFieldComponentProps {
  label: string;
  /** Where the apps use the colour, under the field. */
  hint: string;
  /** The colour as edited: `#RRGGBB`, or what is being typed. */
  value: string;
  /** The colour last saved, shown in the swatch while `value` isn't a colour. */
  savedValue: string;
  onChange: (value: string) => void;
}

/**
 * One brand colour, as the design draws it: a colour wheel that opens the
 * browser's picker, the hex code, a swatch, where the colour is used and
 * how white text reads on it (WCAG AA needs 4.5:1). The screen holds the
 * value and saves it with its other changes.
 */
export function ColorFieldComponent({
  label,
  hint,
  value,
  savedValue,
  onChange,
}: ColorFieldComponentProps) {
  const id = useId();
  const valid = HEX_COLOR.test(value);
  const swatch = valid
    ? value
    : HEX_COLOR.test(savedValue)
      ? savedValue
      : '#FFFFFF';
  const contrast = contrastWithWhite(swatch);
  const meetsAA = contrast >= AA_CONTRAST;

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[#EFE8FF] bg-white p-3">
      <label htmlFor={id} className="text-sm font-semibold text-[#18171B]">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#EFE8FF] bg-white">
          <span
            aria-hidden="true"
            className="h-6 w-6 rounded-full"
            style={{
              background:
                'conic-gradient(#FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
            }}
          />
          <input
            type="color"
            aria-label={`Pick ${label.toLowerCase()}`}
            value={swatch.toLowerCase()}
            onChange={event => onChange(event.target.value.toUpperCase())}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </span>
        <input
          id={id}
          type="text"
          maxLength={7}
          value={value}
          onChange={event => {
            /* "2E1E91" is read as "#2E1E91". */
            const text = event.target.value.trim();
            onChange(text && !text.startsWith('#') ? `#${text}` : text);
          }}
          aria-invalid={!valid}
          className="h-10 min-w-0 flex-1 rounded-lg border border-[#EFE8FF] px-3 text-sm text-[#18171B] uppercase outline-none focus:border-[#450094] aria-[invalid=true]:border-[#C4122F]"
        />
        <span
          aria-hidden="true"
          className="h-10 w-10 shrink-0 rounded-lg border border-[#EFE8FF]"
          style={{ backgroundColor: swatch }}
        />
      </div>
      <p className="text-xs text-[#757889]">{hint}</p>
      {valid ? (
        <p
          className={`flex items-center gap-1 text-[11px] ${
            meetsAA ? 'text-[#007850]' : 'text-[#C4122F]'
          }`}
        >
          <img
            src={meetsAA ? checkIcon : alertIcon}
            alt=""
            className="h-3.5 w-3.5"
          />
          {contrast.toFixed(1)}:1 contrast with white text ·{' '}
          {meetsAA ? 'meets AA' : `below AA (${AA_CONTRAST}:1)`}
        </p>
      ) : (
        <p className="flex items-center gap-1 text-[11px] text-[#C4122F]">
          <img src={alertIcon} alt="" className="h-3.5 w-3.5" />
          Enter a color like #2E1E91
        </p>
      )}
    </div>
  );
}
