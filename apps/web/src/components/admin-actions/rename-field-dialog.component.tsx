import { useState } from 'react';
import { ModalOverlayComponent } from '../common/modal-overlay.component';

/** The configuration service's label limit. */
const MAX_LENGTH = 100;

interface RenameFieldDialogComponentProps {
  title: string;
  currentName: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}

/**
 * The design's "Field Name" popup: the field's English name, Cancel / Save.
 * Save is off while the name is empty or unchanged.
 */
export function RenameFieldDialogComponent({
  title,
  currentName,
  onCancel,
  onSave,
}: RenameFieldDialogComponentProps) {
  const [name, setName] = useState(currentName);
  const trimmed = name.trim();
  const canSave = trimmed.length > 0 && trimmed !== currentName;

  return (
    <ModalOverlayComponent onClose={onCancel}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-field-title"
        onSubmit={event => {
          event.preventDefault();
          if (canSave) onSave(trimmed);
        }}
        className="flex w-[420px] max-w-[90%] flex-col gap-4 rounded-xl bg-white p-6"
      >
        <div className="flex items-center justify-between">
          <h2
            id="rename-field-title"
            className="text-lg font-bold text-[#1B163A]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer text-sm text-[#7F7B92]"
          >
            Close ✕
          </button>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-[#450094]">
          Field Name
          <input
            autoFocus
            value={name}
            maxLength={MAX_LENGTH}
            onChange={event => setName(event.target.value)}
            className="rounded-lg border border-[#EFE8FF] px-3 py-2 text-base font-normal text-[#1B163A] outline-none focus:border-[#450094]"
          />
        </label>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-10 min-w-[100px] cursor-pointer rounded-lg px-5 py-2 text-sm font-bold text-[#450094]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="min-h-10 min-w-[100px] cursor-pointer rounded-lg bg-[#450094] px-5 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save
          </button>
        </div>
      </form>
    </ModalOverlayComponent>
  );
}
