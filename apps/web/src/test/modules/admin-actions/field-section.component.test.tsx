import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FieldSectionComponent } from '../../../modules/admin-actions/field-section.component';
import {
  findAdminSection,
  type AdminFieldSection,
} from '../../../modules/admin-actions/admin-sections';
import {
  useAdminFields,
  useConfigStatus,
} from '../../../hooks/queries/useAdminConfig';
import {
  useDiscardChanges,
  usePublishSection,
  useUpdateAdminField,
} from '../../../hooks/mutations/useAdminConfigMutations';
import { configStatus, fieldRow } from '../../fixtures/admin-config';

vi.mock('../../../hooks/queries/useAdminConfig', () => ({
  useAdminFields: vi.fn(),
  useConfigStatus: vi.fn(),
}));
vi.mock('../../../hooks/mutations/useAdminConfigMutations', () => ({
  useUpdateAdminField: vi.fn(),
  usePublishSection: vi.fn(),
  useDiscardChanges: vi.fn(),
}));

const section = findAdminSection('patient-registration') as AdminFieldSection;
const update = vi.fn();
const publish = vi.fn();
const discard = vi.fn();

const tabs = [
  {
    key: 'personal',
    label: 'Personal',
    fields: [
      fieldRow({
        id: 1,
        key: 'firstName',
        title: 'First Name',
        label: { en: 'First Name' },
        isLocked: true,
        isMandatory: true,
        canToggle: { isEnabled: false, isMandatory: false, isEditable: true },
      }),
      fieldRow({ id: 2 }),
    ],
  },
  {
    key: 'address',
    label: 'Address',
    fields: [
      fieldRow({
        id: 3,
        key: 'postalCode',
        title: 'Postal code',
        label: { en: 'Postal code' },
      }),
    ],
  },
];

function setStatus(published: boolean) {
  vi.mocked(useConfigStatus).mockReturnValue({
    data: configStatus([
      {
        key: 'screens.registration',
        published,
        lastPublish: {
          version: 3,
          publishedAt: '2026-10-28T09:00:00.000Z',
          publishedBy: 'Sakshi Patil',
        },
      },
    ]),
  } as never);
}

beforeEach(() => {
  update.mockReset();
  publish.mockReset();
  discard.mockReset();
  vi.mocked(useAdminFields).mockReturnValue({
    data: tabs,
    isPending: false,
    isError: false,
  } as never);
  vi.mocked(useUpdateAdminField).mockReturnValue({ mutate: update } as never);
  vi.mocked(usePublishSection).mockReturnValue({
    mutate: publish,
    isPending: false,
  } as never);
  vi.mocked(useDiscardChanges).mockReturnValue({
    mutate: discard,
    isPending: false,
  } as never);
  setStatus(false);
});

describe('FieldSectionComponent', () => {
  it('shows the first tab, and switches tabs', () => {
    render(<FieldSectionComponent section={section} />);
    expect(screen.getByRole('tab', { name: 'Personal' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('First Name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Address' }));
    expect(screen.getByText('Postal code')).toBeInTheDocument();
    expect(screen.queryByText('First Name')).not.toBeInTheDocument();
  });

  it('saves a switch at once; locked controls are disabled', () => {
    render(<FieldSectionComponent section={section} />);
    expect(
      screen.getByRole('switch', { name: 'Active: First Name' })
    ).toBeDisabled();
    expect(
      screen.getByRole('checkbox', { name: 'Mandatory: First Name' })
    ).toBeDisabled();
    expect(screen.getByText('Locked')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Mandatory: Middle Name' })
    );
    expect(update).toHaveBeenCalledWith({
      row: tabs[0].fields[1],
      change: { kind: 'flag', flag: 'isMandatory', value: true },
    });
    fireEvent.click(
      screen.getByRole('switch', { name: 'Active: Middle Name' })
    );
    expect(update).toHaveBeenLastCalledWith({
      row: tabs[0].fields[1],
      change: { kind: 'flag', flag: 'isEnabled', value: false },
    });
  });

  it('greys out Mandatory and Edit for a field switched off, keeping Active on', () => {
    vi.mocked(useAdminFields).mockReturnValue({
      data: [
        {
          key: 'personal',
          label: 'Personal',
          fields: [fieldRow({ isEnabled: false, isEditable: true })],
        },
      ],
      isPending: false,
      isError: false,
    } as never);
    render(<FieldSectionComponent section={section} />);
    expect(
      screen.getByRole('checkbox', { name: 'Mandatory: Middle Name' })
    ).toBeDisabled();
    expect(
      screen.getByRole('checkbox', { name: 'Editable: Middle Name' })
    ).toBeDisabled();
    expect(
      screen.getByRole('switch', { name: 'Active: Middle Name' })
    ).toBeEnabled();
  });

  it('renames a field in its popup, keeping the other languages', () => {
    render(<FieldSectionComponent section={section} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rename Middle Name' }));
    const dialog = screen.getByRole('dialog');
    const save = within(dialog).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText('Field Name'), {
      target: { value: ' Second Name ' },
    });
    fireEvent.click(save);
    expect(update).toHaveBeenCalledWith({
      row: tabs[0].fields[1],
      change: { kind: 'label', label: { en: 'Second Name', hi: 'मध्य नाम' } },
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the rename popup on Cancel, starting from the title when there is no English name', () => {
    vi.mocked(useAdminFields).mockReturnValue({
      data: [
        {
          key: 'personal',
          label: 'Personal',
          fields: [fieldRow({ label: { hi: 'मध्य नाम' } })],
        },
      ],
      isPending: false,
      isError: false,
    } as never);
    render(<FieldSectionComponent section={section} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rename Middle Name' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Field Name')).toHaveValue(
      'Middle Name'
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it('asks before publishing, and publishes only on confirm', () => {
    render(<FieldSectionComponent section={section} />);
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(
      'Publish the Patient Registration changes?'
    );

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(publish).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Publish',
      })
    );
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it('disables Publish when the section has nothing new', () => {
    setStatus(true);
    render(<FieldSectionComponent section={section} />);
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    /* The header's status and the footer's chip. */
    expect(screen.getAllByText('Published')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Discard Changes' })
    ).toBeDisabled();
  });

  it('asks before discarding, then goes back to the published version', () => {
    render(<FieldSectionComponent section={section} />);
    expect(
      screen.getByText('Changes saved, not yet published')
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(
      'Discard the unpublished Patient Registration changes? The fields go back to version 3, published on 28 Oct 2026.'
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(discard).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: 'Discard',
      })
    );
    expect(discard).toHaveBeenCalledTimes(1);
  });

  it('before the first publish, shows the changes and discards to the defaults', () => {
    vi.mocked(useConfigStatus).mockReturnValue({
      data: configStatus([
        {
          key: 'screens.registration',
          published: false,
          hasChanges: true,
          lastPublish: null,
        },
      ]),
    } as never);
    render(<FieldSectionComponent section={section} />);
    expect(screen.getAllByText('Unpublished changes')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Discard Changes' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'The fields go back to the default setup.'
    );
  });

  it('keeps Discard off while a click is still saving, and Publish off while discarding', () => {
    vi.mocked(useUpdateAdminField).mockReturnValue({
      mutate: update,
      isPending: true,
    } as never);
    vi.mocked(useDiscardChanges).mockReturnValue({
      mutate: discard,
      isPending: true,
    } as never);
    render(<FieldSectionComponent section={section} />);
    expect(screen.getByRole('button', { name: 'Discarding…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('offers a retry when the fields do not load', () => {
    const refetch = vi.fn();
    vi.mocked(useAdminFields).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: new Error('Network error'),
      refetch,
    } as never);
    render(<FieldSectionComponent section={section} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't load the fields: Network error"
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });
});
