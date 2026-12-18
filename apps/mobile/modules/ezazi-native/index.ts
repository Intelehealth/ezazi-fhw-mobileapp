import { requireOptionalNativeModule } from 'expo';

interface EzaziNativeModule {
  downloadFile(url: string, fileUri: string, headers: Record<string, string>): Promise<void>;
  endProcess(): Promise<void>;
}

/** `null` where the module is not built in: iOS, or an Android build made before it. */
const native = requireOptionalNativeModule<EzaziNativeModule>('EzaziNative');

/** True when this build has the module. */
export function hasEzaziNative(): boolean {
  return native !== null;
}

/** Streams the reply to fileUri. Waits like the legacy: 600 s per gap, no total limit. */
export function downloadFile(
  url: string,
  fileUri: string,
  headers: Record<string, string>,
): Promise<void> {
  if (native === null) return Promise.reject(new Error("Cannot find native module 'EzaziNative'"));
  return native.downloadFile(url, fileUri, headers);
}

/** Ends the process after Reset app's wipe; does nothing where the module is missing. */
export function endProcess(): Promise<void> {
  if (native === null) return Promise.resolve();
  return native.endProcess();
}
