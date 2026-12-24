import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiError, ApiResult } from '@ezazi/api-client';
import { adminConfigService } from '../../services/admin-config.service';
import { showToast } from '../../services/toast';
import { getApiErrorMessage } from '../../utils/error-message';
import { adminConfigKeys } from '../queries/useAdminConfig';
import type {
  AdminBrandingSection,
  AdminSection,
  AdminFieldSection,
} from '../../modules/admin-actions/admin-sections';
import type {
  AdminFieldChange,
  AdminFieldRow,
  AdminFieldTab,
  PublishResult,
  ThemeSave,
} from '../../types/admin-config.types';

type QueryClient = ReturnType<typeof useQueryClient>;

/** A service call's data, or its error thrown, as a mutation wants it. */
async function unwrap<T>(request: Promise<ApiResult<T>>): Promise<T> {
  const result = await request;
  if (!result.ok) throw result.error;
  return result.data;
}

/** Each section action's toasts, worded as the app's others (login's). */
const ACTION_TOASTS = {
  save: {
    done: 'Draft Saved',
    failed: 'Save Failed',
    did: 'saved as a draft',
    do: 'saved',
  },
  discard: {
    done: 'Changes Discarded',
    failed: 'Discard Failed',
    did: 'discarded',
    do: 'discarded',
  },
  publish: {
    done: 'Changes Published',
    failed: 'Publish Failed',
    did: 'published successfully',
    do: 'published',
  },
} as const;

type SectionAction = keyof typeof ACTION_TOASTS;

/** "Patient Registration changes have been discarded." */
function toastDone(action: SectionAction, section: AdminSection) {
  const toast = ACTION_TOASTS[action];
  showToast(
    toast.done,
    `${section.title} changes have been ${toast.did}.`,
    'success'
  );
}

/** The server's reason, else "… changes could not be discarded. Please try again." */
function toastFailed(
  action: SectionAction,
  section: AdminSection,
  error: ApiError
) {
  const toast = ACTION_TOASTS[action];
  showToast(
    toast.failed,
    getApiErrorMessage(
      error,
      `${section.title} changes could not be ${toast.do}. Please try again.`
    ),
    'error'
  );
}

/**
 * A section's screen data (the branding, or the fields) and the publish
 * status, read again. Awaited, so a Save or Discard stays pending until the
 * screen has the new values (White Labelling's form then starts over from
 * them, with nothing unsaved).
 */
function refreshSection(queryClient: QueryClient, section: AdminSection) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey:
        section.kind === 'branding'
          ? adminConfigKeys.theme()
          : adminConfigKeys.fields(section.id),
    }),
    queryClient.invalidateQueries({ queryKey: adminConfigKeys.status() }),
  ]);
}

export interface UpdateAdminFieldInput {
  row: AdminFieldRow;
  change: AdminFieldChange;
}

function applyChange(
  tabs: AdminFieldTab[],
  id: number,
  change: AdminFieldChange
): AdminFieldTab[] {
  return tabs.map(tab => ({
    ...tab,
    fields: tab.fields.map(row => {
      if (row.id !== id) return row;
      return change.kind === 'flag'
        ? { ...row, [change.flag]: change.value }
        : { ...row, label: change.label, title: change.label.en ?? row.title };
    }),
  }));
}

/**
 * Saves one field change at once, as the Angular admin screens do: a switch
 * or a new name goes straight to the configuration service, which marks the
 * section unpublished. The table shows the change immediately; if the save
 * fails it goes back to what it was and an error toast says why. No toast on
 * success: one per click would pile up; Save, Discard and Publish have theirs.
 */
export function useUpdateAdminField(section: AdminFieldSection) {
  const queryClient = useQueryClient();
  const fieldsKey = adminConfigKeys.fields(section.id);

  return useMutation<
    unknown,
    ApiError,
    UpdateAdminFieldInput,
    { previous: AdminFieldTab[] | undefined }
  >({
    mutationFn: ({ row, change }) =>
      unwrap(
        change.kind === 'flag'
          ? adminConfigService.updateFlag(
              section.apiBase,
              row.id,
              change.flag,
              change.value
            )
          : adminConfigService.updateLabel(
              section.apiBase,
              row.id,
              change.label
            )
      ),
    onMutate: async ({ row, change }) => {
      await queryClient.cancelQueries({ queryKey: fieldsKey });
      const previous = queryClient.getQueryData<AdminFieldTab[]>(fieldsKey);
      if (previous) {
        queryClient.setQueryData(
          fieldsKey,
          applyChange(previous, row.id, change)
        );
      }
      return { previous };
    },
    onError: (error, _input, context) => {
      if (context?.previous)
        queryClient.setQueryData(fieldsKey, context.previous);
      showToast(
        'Update Failed',
        getApiErrorMessage(
          error,
          'The change could not be saved. Please try again.'
        ),
        'error'
      );
    },
    /*
     * Refetched either way: a save can change other rows (alternate mobile
     * follows mobile) and the Last Updated column, and the section's card and
     * Publish button now see unpublished changes.
     */
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: fieldsKey });
      void queryClient.invalidateQueries({
        queryKey: adminConfigKeys.status(),
      });
    },
  });
}

/**
 * The White Labelling Save Draft: every changed key in one request, stored
 * all or none. A failure keeps the edits.
 */
export function useSaveTheme(section: AdminBrandingSection) {
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, ThemeSave>({
    mutationFn: changes => unwrap(adminConfigService.saveTheme(changes)),
    onSuccess: async () => {
      await refreshSection(queryClient, section);
      toastDone('save', section);
    },
    onError: error => toastFailed('save', section, error),
  });
}

/**
 * Discard Changes, for any section: back to its last published version (a
 * field section before its first publish, to the seeded one).
 */
export function useDiscardChanges(section: AdminSection) {
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, void>({
    mutationFn: () =>
      unwrap(adminConfigService.discardChanges(section.apiBase)),
    onSuccess: async () => {
      await refreshSection(queryClient, section);
      toastDone('discard', section);
    },
    onError: error => toastFailed('discard', section, error),
  });
}

/**
 * Publishes one section: only its changes go out; the others keep theirs
 * pending. Success and failure get the app's usual toasts (as login's:
 * a Title Case title and a sentence).
 */
export function usePublishSection(section: AdminSection) {
  const queryClient = useQueryClient();

  return useMutation<PublishResult, ApiError, void>({
    mutationFn: () => unwrap(adminConfigService.publish([section.configKey])),
    onSuccess: () => toastDone('publish', section),
    onError: error => toastFailed('publish', section, error),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: adminConfigKeys.status(),
      });
    },
  });
}
