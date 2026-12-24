import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WhiteLabellingComponent } from '../../../modules/admin-actions/white-labelling.component';
import {
  findAdminSection,
  type AdminBrandingSection,
} from '../../../modules/admin-actions/admin-sections';
import {
  useConfigStatus,
  useThemeConfig,
} from '../../../hooks/queries/useAdminConfig';
import {
  useDiscardChanges,
  usePublishSection,
  useSaveTheme,
} from '../../../hooks/mutations/useAdminConfigMutations';
import { showToast } from '../../../services/toast';
import { checkLogoFile } from '../../../utils/theme-config';
import { configStatus } from '../../fixtures/admin-config';
import type {
  ConfigKeyStatus,
  ThemeSettings,
} from '../../../types/admin-config.types';

vi.mock('../../../hooks/queries/useAdminConfig', () => ({
  useThemeConfig: vi.fn(),
  useConfigStatus: vi.fn(),
}));
vi.mock('../../../hooks/mutations/useAdminConfigMutations', () => ({
  useSaveTheme: vi.fn(),
  useDiscardChanges: vi.fn(),
  usePublishSection: vi.fn(),
}));
vi.mock('../../../services/toast', () => ({ showToast: vi.fn() }));
vi.mock('../../../utils/theme-config', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../utils/theme-config')>()),
  checkLogoFile: vi.fn(),
}));

const section = findAdminSection('white-labelling') as AdminBrandingSection;
const save = vi.fn();
const discard = vi.fn();
const publish = vi.fn();

const theme: ThemeSettings = {
  appName: 'Ezazi',
  logo: 'assets/images/default-logo.png',
  thumbnailLogo: 'assets/images/thumbnailLogo-1733.png',
  primaryColor: '#2E1E91',
  secondaryColor: '#5B47D6',
  helpTourConfig: '[{"title":"Welcome to Help Tour"}]',
};

const LAST_PUBLISH = {
  version: 3,
  publishedAt: '2026-10-28T10:45:00.000Z',
  publishedBy: 'Sakshi Patil',
};

function setStatus(status: Partial<ConfigKeyStatus>) {
  vi.mocked(useConfigStatus).mockReturnValue({
    data: configStatus([
      {
        key: 'themeConfig',
        published: false,
        lastPublish: LAST_PUBLISH,
        ...status,
      },
    ]),
  } as never);
}

const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  vi.mocked(useThemeConfig).mockReturnValue({
    data: theme,
    isPending: false,
    isError: false,
  } as never);
  setStatus({ published: true });
  save.mockReset();
  discard.mockReset();
  publish.mockReset();
  vi.mocked(showToast).mockReset();
  vi.mocked(checkLogoFile).mockReset();
  vi.mocked(useSaveTheme).mockReturnValue({
    mutate: save,
    isPending: false,
  } as never);
  vi.mocked(useDiscardChanges).mockReturnValue({
    mutate: discard,
    isPending: false,
  } as never);
  vi.mocked(usePublishSection).mockReturnValue({
    mutate: publish,
    isPending: false,
  } as never);
  /* jsdom has no object URLs: a picked file shows as this one. */
  URL.createObjectURL = vi.fn(() => 'blob:picked-logo');
  URL.revokeObjectURL = vi.fn();
});

describe('WhiteLabellingComponent', () => {
  it('shows the saved branding, and the published state in the footer', () => {
    render(<WhiteLabellingComponent section={section} />);
    expect(screen.getByLabelText('Application name')).toHaveValue('Ezazi');
    expect(screen.getByText('Default eZazi logo')).toBeInTheDocument();
    expect(screen.getByText('Custom thumbnail')).toBeInTheDocument();
    expect(screen.getByLabelText('Primary Color')).toHaveValue('#2E1E91');
    expect(
      screen.getByText(/12\.3:1 contrast with white text · meets AA/)
    ).toBeInTheDocument();
    expect(screen.getByText(/6\.3:1 contrast/)).toBeInTheDocument();
    expect(screen.getByLabelText('Help Tour JSON')).toHaveValue(
      theme.helpTourConfig
    );
    expect(screen.getByText('Valid JSON')).toBeInTheDocument();
    expect(button('View User Manual')).toBeDisabled();

    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText('No Published Changes')).toBeInTheDocument();
    expect(screen.getByText(/^Live v3 · 28 Oct 2026, /)).toBeInTheDocument();
    expect(button('Discard Changes')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    expect(button('Save Draft')).toBeDisabled();
    expect(button('Publish')).toBeDisabled();
  });

  it('keeps edits in the form until Save, then saves only what changed', () => {
    render(<WhiteLabellingComponent section={section} />);
    fireEvent.change(screen.getByLabelText('Application name'), {
      target: { value: ' Mamta ' },
    });
    fireEvent.change(screen.getByLabelText('Primary Color'), {
      target: { value: 'fd8c3e' },
    });
    expect(screen.getByLabelText('Primary Color')).toHaveValue('#fd8c3e');
    expect(
      screen.getByText(/2\.3:1 contrast with white text · below AA \(4\.5:1\)/)
    ).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(button('Publish')).toBeDisabled();

    fireEvent.click(button('Save Draft'));
    expect(save).toHaveBeenCalledWith({
      appName: 'Mamta',
      primaryColor: '#FD8C3E',
    });
  });

  it('cannot save while a value is invalid', () => {
    render(<WhiteLabellingComponent section={section} />);
    const textarea = screen.getByLabelText('Help Tour JSON');

    fireEvent.change(screen.getByLabelText('Application name'), {
      target: { value: '   ' },
    });
    expect(screen.getByText('Enter the application name.')).toBeInTheDocument();
    expect(button('Save Draft')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Application name'), {
      target: { value: 'Ezazi' },
    });

    fireEvent.change(screen.getByLabelText('Primary Color'), {
      target: { value: '#2E1E' },
    });
    expect(screen.getByText('Enter a color like #2E1E91')).toBeInTheDocument();
    expect(button('Save Draft')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Primary Color'), {
      target: { value: '#2E1E91' },
    });

    fireEvent.change(textarea, { target: { value: '{"title":"Help"}' } });
    expect(
      screen.getByText('Invalid JSON: The help tour must be a JSON array')
    ).toBeInTheDocument();
    expect(button('Save Draft')).toBeDisabled();
    fireEvent.change(textarea, { target: { value: '' } });
    expect(screen.getByText('Enter the help tour JSON')).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: '[{"title":"Help"}]' } });
    fireEvent.click(button('Save Draft'));
    expect(save).toHaveBeenCalledWith({ helpTourConfig: '[{"title":"Help"}]' });
  });

  it('Discard Changes drops unsaved edits without touching the saved draft', () => {
    render(<WhiteLabellingComponent section={section} />);
    fireEvent.change(screen.getByLabelText('Primary Color'), {
      target: { value: '#0A7D55' },
    });
    fireEvent.click(button('Discard Changes'));
    expect(
      screen.getByText(
        'Discard your unsaved White Labelling edits? The form goes back to what is saved.'
      )
    ).toBeInTheDocument();
    fireEvent.click(button('Discard'));
    expect(discard).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Primary Color')).toHaveValue('#2E1E91');
    expect(screen.getByTestId('live-preview-primary')).toHaveStyle({
      backgroundColor: '#2E1E91',
    });
    expect(button('Save Draft')).toBeDisabled();
  });

  it('shows a picked logo at once and uploads it on Save; says why one is refused', async () => {
    const { container } = render(<WhiteLabellingComponent section={section} />);
    const [logoInput] = container.querySelectorAll('input[type="file"]');
    const logo = new File(['png'], 'my-logo.png', { type: 'image/png' });

    vi.mocked(checkLogoFile).mockResolvedValue(
      'The image must be 1 MB or smaller.'
    );
    fireEvent.change(logoInput, { target: { files: [logo] } });
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith(
        'Upload Failed',
        'The image must be 1 MB or smaller.',
        'error'
      )
    );
    expect(screen.getByTestId('live-preview-logo')).toHaveAttribute(
      'src',
      expect.stringContaining('assets/images/default-logo.png')
    );

    vi.mocked(checkLogoFile).mockResolvedValue(null);
    fireEvent.change(logoInput, { target: { files: [logo] } });
    await waitFor(() =>
      expect(screen.getByTestId('live-preview-logo')).toHaveAttribute(
        'src',
        'blob:picked-logo'
      )
    );
    expect(screen.getByText('my-logo.png')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();

    fireEvent.click(button('Save Draft'));
    expect(save).toHaveBeenCalledWith({ logo });
  });

  it('names custom and default logos, and saves a picked thumbnail', async () => {
    vi.mocked(useThemeConfig).mockReturnValue({
      data: {
        ...theme,
        logo: 'uploads/logo-1733.png',
        thumbnailLogo: 'assets/images/default-thumbnail.png',
      },
      isPending: false,
      isError: false,
    } as never);
    const { container } = render(<WhiteLabellingComponent section={section} />);
    expect(screen.getByText('Custom logo')).toBeInTheDocument();
    expect(screen.getByText('Default eZazi thumbnail')).toBeInTheDocument();

    const [, thumbnailInput] = container.querySelectorAll('input[type="file"]');
    const thumbnail = new File(['png'], 'thumb.png', { type: 'image/png' });
    vi.mocked(checkLogoFile).mockResolvedValue(null);
    fireEvent.change(thumbnailInput, { target: { files: [thumbnail] } });
    await waitFor(() =>
      expect(screen.getByText('thumb.png')).toBeInTheDocument()
    );
    fireEvent.click(button('Save Draft'));
    expect(save).toHaveBeenCalledWith({ thumbnailLogo: thumbnail });
  });

  it('shows the picked logos uploading while the draft saves', async () => {
    const { container, rerender } = render(
      <WhiteLabellingComponent section={section} />
    );
    vi.mocked(checkLogoFile).mockResolvedValue(null);
    const [logoInput, thumbnailInput] =
      container.querySelectorAll('input[type="file"]');
    const file = new File(['png'], 'pick.png', { type: 'image/png' });
    fireEvent.change(logoInput, { target: { files: [file] } });
    fireEvent.change(thumbnailInput, { target: { files: [file] } });
    await waitFor(() =>
      expect(screen.getAllByText('pick.png')).toHaveLength(2)
    );

    vi.mocked(useSaveTheme).mockReturnValue({
      mutate: save,
      isPending: true,
    } as never);
    rerender(<WhiteLabellingComponent section={section} />);
    expect(screen.getAllByText('Uploading…')).toHaveLength(2);
  });

  it('starts the form over when the saved branding changes', () => {
    const { rerender } = render(<WhiteLabellingComponent section={section} />);
    fireEvent.change(screen.getByLabelText('Application name'), {
      target: { value: 'Draft name' },
    });
    vi.mocked(useThemeConfig).mockReturnValue({
      data: { ...theme, appName: 'Mamta' },
      isPending: false,
      isError: false,
    } as never);
    rerender(<WhiteLabellingComponent section={section} />);
    expect(screen.getByLabelText('Application name')).toHaveValue('Mamta');
    expect(button('Save Draft')).toBeDisabled();
  });

  it('shows no publish state until the status loads', () => {
    vi.mocked(useConfigStatus).mockReturnValue({ data: undefined } as never);
    render(<WhiteLabellingComponent section={section} />);
    expect(screen.getByText('No Published Changes')).toBeInTheDocument();
    expect(button('Discard Changes')).toBeDisabled();
    expect(button('Publish')).toBeDisabled();
  });

  it('shows colours in the live preview as they are edited', () => {
    render(<WhiteLabellingComponent section={section} />);
    const primary = screen.getByTestId('live-preview-primary');
    const secondary = screen.getByTestId('live-preview-secondary');
    expect(primary).toHaveStyle({ backgroundColor: '#2E1E91' });
    expect(secondary).toHaveStyle({ color: '#5B47D6' });

    fireEvent.change(screen.getByLabelText('Primary Color'), {
      target: { value: '#0A7D55' },
    });
    fireEvent.change(screen.getByLabelText('Pick secondary color'), {
      target: { value: '#c4122f' },
    });
    expect(primary).toHaveStyle({ backgroundColor: '#0A7D55' });
    expect(secondary).toHaveStyle({ color: '#C4122F' });

    /* A half-typed colour shows the saved one. */
    fireEvent.change(screen.getByLabelText('Primary Color'), {
      target: { value: '#0A7' },
    });
    expect(primary).toHaveStyle({ backgroundColor: '#2E1E91' });
  });

  it('publishes saved changes after confirming', () => {
    setStatus({ published: false });
    render(<WhiteLabellingComponent section={section} />);
    expect(screen.getByText('Unpublished changes')).toBeInTheDocument();
    expect(
      screen.getByText('Draft saved, not yet published')
    ).toBeInTheDocument();

    fireEvent.click(button('Publish'));
    expect(
      screen.getByText(/Publish the White Labelling changes\?/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Publish' })[1]);
    expect(publish).toHaveBeenCalled();
  });

  it('discards saved changes back to the published version after confirming', () => {
    setStatus({ published: false });
    render(<WhiteLabellingComponent section={section} />);

    fireEvent.click(button('Discard Changes'));
    expect(
      screen.getByText(
        'Discard the White Labelling draft? The branding goes back to version 3, published on 28 Oct 2026.'
      )
    ).toBeInTheDocument();
    fireEvent.click(button('Discard'));
    expect(discard).toHaveBeenCalled();
  });

  it('discards a saved draft with unsaved edits too, only once confirmed', () => {
    setStatus({ published: false });
    render(<WhiteLabellingComponent section={section} />);
    fireEvent.change(screen.getByLabelText('Application name'), {
      target: { value: 'Draft name' },
    });

    fireEvent.click(button('Discard Changes'));
    expect(
      screen.getByText(
        'Discard the White Labelling draft and your unsaved edits? The branding goes back to version 3, published on 28 Oct 2026.'
      )
    ).toBeInTheDocument();
    fireEvent.click(button('Cancel'));
    expect(discard).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Application name')).toHaveValue('Draft name');

    fireEvent.click(button('Discard Changes'));
    fireEvent.click(button('Discard'));
    expect(discard).toHaveBeenCalledTimes(1);
    act(() => discard.mock.calls[0][1].onSuccess());
    expect(screen.getByLabelText('Application name')).toHaveValue('Ezazi');
  });

  it('has nothing to discard before the first publish', () => {
    setStatus({ published: false, lastPublish: null });
    render(<WhiteLabellingComponent section={section} />);
    expect(screen.getByText('Not published yet')).toBeInTheDocument();
    expect(screen.getByText('No version is live yet')).toBeInTheDocument();
    expect(button('Discard Changes')).toBeDisabled();
    expect(button('Publish')).toBeEnabled();
  });

  it('offers to try again when the branding does not load', () => {
    const refetch = vi.fn();
    vi.mocked(useThemeConfig).mockReturnValue({
      isPending: false,
      isError: true,
      error: new Error('Network Error'),
      refetch,
    } as never);
    render(<WhiteLabellingComponent section={section} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't load the branding: Network Error"
    );
    expect(button('Publish')).toBeDisabled();
    fireEvent.click(button('Try again'));
    expect(refetch).toHaveBeenCalled();
  });
});
