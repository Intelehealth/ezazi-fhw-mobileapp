import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LoadStateComponent } from '../../../components/admin-actions/load-state.component';
import { PublishButtonComponent } from '../../../components/admin-actions/publish-button.component';
import { SaveFooterComponent } from '../../../components/admin-actions/save-footer.component';
import type { ConfigKeyStatus } from '../../../types/admin-config.types';

const pending: ConfigKeyStatus = {
  key: 'themeConfig',
  published: false,
  lastPublish: {
    version: 3,
    publishedAt: '2026-10-28T10:45:00.000Z',
    publishedBy: 'Sakshi Patil',
  },
};

describe('LoadStateComponent', () => {
  it('says what is loading', () => {
    render(
      <LoadStateComponent
        what="fields"
        isPending
        error={null}
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText('Loading fields…')).toBeInTheDocument();
  });

  it('says why the load failed and offers to try again', () => {
    const onRetry = vi.fn();
    render(
      <LoadStateComponent
        what="branding"
        isPending={false}
        error={new Error('Network Error')}
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't load the branding: Network Error"
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows nothing once loaded', () => {
    const { container } = render(
      <LoadStateComponent
        what="fields"
        isPending={false}
        error={null}
        onRetry={vi.fn()}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('PublishButtonComponent', () => {
  const renderButton = (
    props: Partial<Parameters<typeof PublishButtonComponent>[0]> = {}
  ) => {
    const onPublish = vi.fn();
    render(
      <PublishButtonComponent
        sectionTitle="Stage 3"
        status={pending}
        statusFailed={false}
        publishing={false}
        onPublish={onPublish}
        {...props}
      />
    );
    return {
      onPublish,
      button: screen.getByRole('button', { name: 'Publish' }),
    };
  };

  it('publishes only once confirmed', () => {
    const { onPublish, button } = renderButton();
    fireEvent.click(button);
    expect(
      screen.getByText(
        'Publish the Stage 3 changes? The apps get them on their next config download.'
      )
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onPublish).not.toHaveBeenCalled();

    fireEvent.click(button);
    fireEvent.click(screen.getAllByRole('button', { name: 'Publish' })[1]);
    expect(onPublish).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'nothing is waiting',
      { status: { ...pending, published: true } },
      'No changes to publish',
    ],
    [
      'the status did not load',
      { status: undefined, statusFailed: true },
      "Couldn't load the publish status",
    ],
    [
      'the screen says to wait',
      { blockedReason: 'Save the draft before publishing' },
      'Save the draft before publishing',
    ],
  ])('is off, saying why, when %s', (_case, props, reason) => {
    const { button } = renderButton(props);
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', reason);
  });

  it('is off while the screen is busy', () => {
    renderButton({ disabled: true });
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  it('says it is publishing', () => {
    render(
      <PublishButtonComponent
        sectionTitle="Stage 3"
        status={pending}
        statusFailed={false}
        publishing
        onPublish={vi.fn()}
      />
    );
    expect(screen.getByRole('button', { name: 'Publishing…' })).toBeDisabled();
  });
});

describe('SaveFooterComponent', () => {
  const renderFooter = (
    props: Partial<Parameters<typeof SaveFooterComponent>[0]> = {}
  ) =>
    render(
      <SaveFooterComponent
        status={pending}
        dirty={false}
        canDiscard={false}
        canSave={false}
        saving={false}
        discarding={false}
        onDiscard={vi.fn()}
        onSave={vi.fn()}
        {...props}
      />
    );

  it('says why Discard Changes and Save Draft are off', () => {
    renderFooter();
    expect(
      screen.getByRole('button', { name: 'Discard Changes' })
    ).toHaveAttribute('title', 'No changes to discard');
    expect(screen.getByRole('button', { name: 'Save Draft' })).toHaveAttribute(
      'title',
      'No changes to save'
    );
  });

  it('says it is saving or discarding, with both buttons off', () => {
    const { unmount } = renderFooter({
      dirty: true,
      canSave: true,
      saving: true,
    });
    expect(
      screen.getByRole('button', { name: 'Saving draft…' })
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Discard Changes' })
    ).toBeDisabled();
    unmount();

    renderFooter({ canDiscard: true, discarding: true });
    expect(screen.getByRole('button', { name: 'Discarding…' })).toBeDisabled();
  });

  it('shows no chip until the status loads', () => {
    renderFooter({ status: undefined });
    expect(screen.getByText('No Published Changes')).toBeInTheDocument();
    expect(screen.getByText('No version is live yet')).toBeInTheDocument();
    expect(screen.queryByText('Published')).toBeNull();
  });
});
