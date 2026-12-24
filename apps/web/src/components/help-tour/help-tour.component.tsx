import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import closeIcon from '../../assets/svgs/close-x.svg';
import { findTourTarget, type TourStep } from '../../utils/help-tour';

interface HelpTourComponentProps {
  steps: TourStep[];
  /** The tour ended: Finish, the X or Escape. */
  onClose: () => void;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Space between the element and its highlight, as intro.js's helperElementPadding. */
const PADDING = 10;
const TOOLTIP_WIDTH = 328;
const MARGIN = 16;

function measure(element: Element | null): Box | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return {
    top: rect.top - PADDING,
    left: rect.left - PADDING,
    width: rect.width + PADDING * 2,
    height: rect.height + PADDING * 2,
  };
}

/** Below the highlight when it fits, else above; kept inside the window. */
function tooltipPosition(box: Box): CSSProperties {
  const left = Math.min(
    Math.max(box.left, MARGIN),
    window.innerWidth - TOOLTIP_WIDTH - MARGIN
  );
  const below = box.top + box.height + MARGIN;
  return below + 220 <= window.innerHeight
    ? { top: below, left }
    : { bottom: window.innerHeight - box.top + MARGIN, left };
}

/**
 * The help tour, as the eZazi doctor portal shows it (intro.js with its
 * `my-*-class` styles): the page dimmed, the step's element cut out with a
 * rounded frame, and a lilac card with the step number, the text, Back and
 * Next → / Finish. A step without an element on the page is shown in the
 * middle of the screen. Clicking the dimmed page does nothing; Escape or the
 * X ends the tour, the arrow keys move through it.
 */
export function HelpTourComponent({ steps, onClose }: HelpTourComponentProps) {
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const next = useCallback(() => {
    if (isLast) onClose();
    else setIndex(i => i + 1);
  }, [isLast, onClose]);
  const back = useCallback(() => setIndex(i => Math.max(0, i - 1)), []);

  /* Scroll the step's element into view and frame it; follow it on scroll and resize. */
  useLayoutEffect(() => {
    const element = findTourTarget(step?.target);
    element?.scrollIntoView?.({ block: 'center' });
    setBox(measure(element));
    const update = () => setBox(measure(element));
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [step]);

  useEffect(() => {
    nextButton.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') next();
      else if (event.key === 'ArrowLeft') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, next, back]);

  if (!step) return null;

  const card = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Help tour"
      className="flex flex-col gap-4 rounded-[20px] bg-[#D7D4EA] p-5 text-[#1B163A]"
      style={{ width: TOOLTIP_WIDTH }}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-md bg-[#2E1E91] px-2.5 py-1.5 text-sm font-bold text-white">
          {index + 1}/{steps.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close help tour"
          className="cursor-pointer"
        >
          <img src={closeIcon} alt="" className="h-4 w-4" />
        </button>
      </div>
      {step.title && <h2 className="text-base font-bold">{step.title}</h2>}
      <p className="text-sm leading-5">{step.content}</p>
      <div className="flex items-center justify-between gap-3">
        {index > 0 ? (
          <button
            type="button"
            onClick={back}
            className="cursor-pointer rounded-md bg-white p-2.5 text-sm font-bold text-[#2E1E91]"
          >
            ← Back
          </button>
        ) : (
          <span />
        )}
        <button
          ref={nextButton}
          type="button"
          onClick={next}
          className="cursor-pointer rounded-md bg-white p-2.5 text-sm font-bold text-[#2E1E91]"
        >
          {isLast ? 'Finish' : 'Next →'}
        </button>
      </div>
    </div>
  );

  return createPortal(
    <div className="fixed inset-0 z-[1100]">
      {box ? (
        <>
          {/* Catches clicks on the page; the frame's shadow dims it. */}
          <div className="absolute inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-[12px_12px_0_12px]"
            style={{
              ...box,
              boxShadow: '0 0 0 5000px rgba(33, 33, 33, 0.5)',
            }}
          />
          <div className="fixed" style={tooltipPosition(box)}>
            {card}
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-[rgba(33,33,33,0.5)]">
          {card}
        </div>
      )}
    </div>,
    document.body
  );
}
