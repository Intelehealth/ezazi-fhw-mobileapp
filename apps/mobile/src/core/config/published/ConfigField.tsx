import type { ReactElement, ReactNode } from 'react';
import type { FieldPath } from '@ezazi/schemas';
import type { FieldView } from './fieldView';
import { useField } from './hooks';

interface ConfigFieldProps {
  readonly path: FieldPath;
  /** Renders the field; gets `required`, `editable`, `labelOverride`, `options`, `range`. */
  readonly children: (field: FieldView) => ReactNode;
}

/** Renders nothing for a hidden field; otherwise hands the field's config to `children`. */
export function ConfigField({ path, children }: ConfigFieldProps): ReactElement | null {
  const field = useField(path);
  if (!field.visible) return null;
  return <>{children(field)}</>;
}
