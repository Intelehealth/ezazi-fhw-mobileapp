import { useRef } from 'react';
import uploadIcon from '../../assets/svgs/admin/upload.svg';
import { LOGO_TYPES } from '../../utils/theme-config';

interface ImageUploadCardComponentProps {
  /** The field's label, e.g. "Upload Logo"; also names the Upload button. */
  label: string;
  /** "Default eZazi logo", or what replaced it. */
  title: string;
  hint: string;
  /** The current image's URL. */
  imageUrl: string;
  uploading: boolean;
  /** A file was picked: the screen checks it and uploads it. */
  onPick: (file: File) => void;
}

/**
 * One logo, as the design draws it: the image on a checkerboard (so a
 * transparent logo shows), its name and the file rules, and an Upload
 * button that opens the file picker. The pick uploads at once.
 */
export function ImageUploadCardComponent({
  label,
  title,
  hint,
  imageUrl,
  uploading,
  onPick,
}: ImageUploadCardComponentProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-[#18171B]">{label}</span>
      <div className="flex items-center gap-4 rounded-lg border border-[#EFE8FF] bg-white p-3">
        <div
          className="flex h-[60px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded bg-[length:12px_12px]"
          style={{
            backgroundImage:
              'repeating-conic-gradient(#E4E4E7 0% 25%, #FFFFFF 0% 50%)',
          }}
        >
          {imageUrl && (
            <img
              src={imageUrl}
              alt={title}
              className="max-h-full max-w-full object-contain"
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col items-start gap-2">
          <div>
            <p className="text-sm font-semibold text-[#18171B]">{title}</p>
            <p className="text-xs text-[#757889]">{hint}</p>
          </div>
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading}
            aria-label={label}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#EFE8FF] bg-white px-3 text-sm font-semibold text-[#450094] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <img src={uploadIcon} alt="" className="h-4 w-4" />
            {uploading ? 'Uploading…' : 'Upload'}
          </button>
          <input
            ref={input}
            type="file"
            accept={LOGO_TYPES.join(',')}
            className="hidden"
            data-testid={`${label} file`}
            onChange={event => {
              const file = event.target.files?.[0];
              /* Cleared so picking the same file again still fires. */
              event.target.value = '';
              if (file) onPick(file);
            }}
          />
        </div>
      </div>
    </div>
  );
}
