import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiError } from '@ezazi/api-client';
import { adminConfigService } from '../../services/admin-config.service';
import { showToast } from '../../services/toast';
import { adminConfigKeys } from '../queries/useAdminConfig';
import type {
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
 * success: only publishing announces itself.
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
    mutationFn: async ({ row, change }) => {
      const result =
        change.kind === 'flag'
          ? await adminConfigService.updateFlag(
              section.apiBase,
              row.id,
              change.flag,
              change.value
            )
          : await adminConfigService.updateLabel(
              section.apiBase,
              row.id,
              change.label
            );
      if (!result.ok) throw result.error;
      return result.data;
    },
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
      showToast('Update failed', error.message, 'error');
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
 * The branding and its publish status, read again after a save or discard.
 * Awaited, so the mutation stays pending until the screen has the new
 * values (the form then starts over from them, with nothing unsaved).
 */
function refreshTheme(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: adminConfigKeys.theme() }),
    queryClient.invalidateQueries({ queryKey: adminConfigKeys.status() }),
  ]);
}

/**
 * The White Labelling Save: every changed key in one request, stored all or
 * none. A failure keeps the edits and gets an error toast; success is
 * silent (the footer turns to unpublished changes), as for the fields.
 */
export function useSaveTheme() {
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, ThemeSave>({
    mutationFn: async changes => {
      const result = await adminConfigService.saveTheme(changes);
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: () => refreshTheme(queryClient),
    onError: error => showToast('Save failed', error.message, 'error'),
  });
}

/** Discard Changes: the branding goes back to its last published version. */
export function useDiscardThemeChanges() {
  const queryClient = useQueryClient();

  return useMutation<unknown, ApiError, void>({
    mutationFn: async () => {
      const result = await adminConfigService.discardThemeChanges();
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: () => refreshTheme(queryClient),
    onError: error => showToast('Discard failed', error.message, 'error'),
  });
}

/**
 * Publishes one section: only its changes go out; the others keep theirs
 * pending. Announces itself as the design's toast.
 */
export function usePublishSection(section: AdminSection) {
  const queryClient = useQueryClient();

  return useMutation<PublishResult, ApiError, void>({
    mutationFn: async () => {
      const result = await adminConfigService.publish([section.configKey]);
      if (!result.ok) throw result.error;
      return result.data;
    },
    onSuccess: () => {
      showToast(
        'Changes published!',
        `${section.title} changes published successfully!`,
        'success'
      );
    },
    onError: error => {
      showToast('Publish failed', error.message, 'error');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: adminConfigKeys.status(),
      });
    },
  });
}
