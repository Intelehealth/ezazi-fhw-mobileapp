import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CheckBoxComponent } from '../../../components/admin-actions/check-box.component';
import { LoadStateComponent } from '../../../components/admin-actions/load-state.component';
import { PublishButtonComponent } from '../../../components/admin-actions/publish-button.component';
import { SaveFooterComponent } from '../../../components/admin-actions/save-footer.component';
import { SectionHeaderComponent } from '../../../components/admin-actions/section-header.component';
import { ToggleSwitchComponent } from '../../../components/admin-actions/toggle-switch.component';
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
        discarding={false}
        onDiscard={vi.fn()}
        save={{ canSave: false, saving: false, onSave: vi.fn() }}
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
      save: { canSave: true, saving: true, onSave: vi.fn() },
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

  it('has no Save Draft where each change saves at once', () => {
    renderFooter({ save: undefined, canDiscard: true });
    expect(screen.queryByRole('button', { name: 'Save Draft' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Discard Changes' })
    ).toBeEnabled();
    expect(
      screen.getByText('Changes saved, not yet published')
    ).toBeInTheDocument();
  });

  it('counts changes made before the first publish', () => {
    renderFooter({
      save: undefined,
      status: {
        key: 'screens.registration',
        published: false,
        hasChanges: true,
        lastPublish: null,
      },
    });
    expect(screen.getByText('Unpublished changes')).toBeInTheDocument();
    expect(screen.getByText('No version is live yet')).toBeInTheDocument();
  });
});

describe('CheckBoxComponent', () => {
  const renderBox = (
    props: Partial<Parameters<typeof CheckBoxComponent>[0]> = {}
  ) => {
    const onChange = vi.fn();
    render(
      <CheckBoxComponent
        checked={false}
        label="Mandatory: Middle name"
        onChange={onChange}
        {...props}
      />
    );
    const box = screen.getByRole('checkbox', {
      name: 'Mandatory: Middle name',
    });
    const wrapper = box.parentElement as HTMLElement;
    return {
      onChange,
      box,
      face: wrapper.firstElementChild as HTMLElement,
      tick: () => wrapper.querySelector('svg'),
    };
  };

  it('is white with a grey border when off, and turns on when clicked', () => {
    const { onChange, box, face, tick } = renderBox();
    expect(face).toHaveClass(
      'h-full',
      'rounded',
      'bg-white',
      'border-[#D5D3DE]'
    );
    expect(tick()).toBeNull();
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('is solid green with a tick when on', () => {
    const { box, face, tick } = renderBox({ checked: true });
    expect(box).toBeChecked();
    expect(face).toHaveClass('bg-[#0FB872]');
    expect(tick()).toHaveClass('text-white');
    expect(tick()?.getAttribute('stroke-width')).toBe('1.78');
  });

  it('is solid grey, with a white tick, when it cannot be changed', () => {
    const { box, face, tick } = renderBox({ checked: true, disabled: true });
    expect(box).toBeDisabled();
    expect(face).toHaveClass('bg-[#DEDDE3]');
    expect(tick()).toHaveClass('text-white');
  });
});

describe('ToggleSwitchComponent', () => {
  it.each([
    [true, false, 'bg-[#450094]'],
    [true, true, 'bg-[#A48BD6]'],
    [false, false, 'bg-[#D9D6E5]'],
    [false, true, 'bg-[#ECEAF2]'],
  ])('on=%s, locked=%s is %s', (checked, disabled, colour) => {
    render(
      <ToggleSwitchComponent
        checked={checked}
        disabled={disabled}
        label="Active: Gender"
        onChange={vi.fn()}
      />
    );
    const toggle = screen.getByRole('switch', { name: 'Active: Gender' });
    expect(toggle).toHaveClass(colour);
    expect(toggle).not.toHaveClass('opacity-50');
  });
});

describe('SectionHeaderComponent', () => {
  const renderHeader = (divider?: boolean) =>
    render(
      <SectionHeaderComponent
        icon="icon.svg"
        title="Patient Registration"
        action={<button type="button">Publish</button>}
        divider={divider}
      />
    );

  it('draws the faint line under the title when asked', () => {
    renderHeader(true);
    const header = screen.getByRole('banner');
    expect(header).toHaveClass('border-b', 'border-[#EFE8FF]', 'pb-4');
    expect(
      screen.getByRole('heading', { name: 'Patient Registration' })
    ).toBeInTheDocument();
  });

  it('has no line by default', () => {
    renderHeader();
    expect(screen.getByRole('banner')).not.toHaveClass('border-b');
  });
});
