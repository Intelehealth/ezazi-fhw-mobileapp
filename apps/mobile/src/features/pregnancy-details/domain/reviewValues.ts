import { formatDate } from '@/core/utils/calendar';
import { parseStoredDate } from '@/core/utils/datetime';

/** A stored `dd/MM/yyyy` as the review shows it, `DD MMM YYYY`; '' when unreadable. */
export function reviewDate(stored: string): string {
  const date = parseStoredDate(stored);
  return date === null ? '' : formatDate(date, 'AD');
}

/** A stored `"HH:mm "` without the legacy trailing space. */
export function reviewTime(stored: string): string {
  return stored.trimEnd();
}
