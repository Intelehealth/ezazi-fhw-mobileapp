import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ColorFieldComponent } from '../../../components/admin-actions/color-field.component';
import { FieldTableComponent } from '../../../components/admin-actions/field-table.component';
import { ImageUploadCardComponent } from '../../../components/admin-actions/image-upload-card.component';
import { LivePreviewComponent } from '../../../components/admin-actions/live-preview.component';
import { fieldRow } from '../../fixtures/admin-config';

describe('FieldTableComponent', () => {
  const renderTable = (rows = [fieldRow()]) => {
    const onToggle = vi.fn();
    const onRename = vi.fn();
    render(
      <FieldTableComponent
        rows={rows}
        onToggle={onToggle}
        onRename={onRename}
      />
    );
    return { onToggle, onRename };
  };

  it('shows a dash where a field has no Edit setting, platform or date', () => {
    renderTable([
      fieldRow({ isEditable: null, platform: null, updatedAt: 'not a date' }),
    ]);
    expect(screen.getByTitle('Not applicable')).toHaveTextContent('–');
    expect(
      screen.queryByRole('checkbox', { name: 'Editable: Middle Name' })
    ).toBeNull();
    expect(screen.getAllByText('–')).toHaveLength(3);
  });

  it('names the field a dependent one follows, with a link icon', () => {
    renderTable([
      fieldRow({
        key: 'age',
        title: 'Age (years)',
        parentTitle: 'Date of Birth',
        canToggle: { isEnabled: false, isMandatory: false, isEditable: false },
      }),
    ]);
    const chip = screen.getByText('Follows Date of Birth');
    expect(chip.querySelector('svg')).not.toBeNull();
    expect(
      screen.getByRole('switch', { name: 'Active: Age (years)' })
    ).toBeDisabled();
  });

  it('passes a click on a checkbox or the title to the screen', () => {
    const { onToggle, onRename } = renderTable();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Editable: Middle Name' })
    );
    expect(onToggle).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'middleName' }),
      'isEditable',
      false
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rename Middle Name' }));
    expect(onRename).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'middleName' })
    );
  });
});

describe('ColorFieldComponent', () => {
  it('shows white while neither the typed nor the saved colour is valid', () => {
    render(
      <ColorFieldComponent
        label="Primary Color"
        hint="Buttons"
        value="#12"
        savedValue=""
        onChange={vi.fn()}
      />
    );
    expect(screen.getByLabelText('Pick primary color')).toHaveValue('#ffffff');
    expect(screen.getByLabelText('Primary Color')).toHaveAttribute(
      'aria-invalid',
      'true'
    );
  });
});

describe('ImageUploadCardComponent', () => {
  const renderCard = (uploading: boolean) => {
    const onPick = vi.fn();
    render(
      <ImageUploadCardComponent
        label="Upload Logo"
        title="Custom logo"
        hint="PNG, JPG or SVG"
        imageUrl=""
        uploading={uploading}
        onPick={onPick}
      />
    );
    return onPick;
  };

  it('opens the file picker from Upload, and shows no image without one', () => {
    renderCard(false);
    const picker = screen.getByTestId('Upload Logo file');
    const click = vi.spyOn(picker, 'click');
    fireEvent.click(screen.getByRole('button', { name: 'Upload Logo' }));
    expect(click).toHaveBeenCalled();
    expect(screen.queryByRole('img', { name: 'Custom logo' })).toBeNull();
  });

  it('ignores a picker closed without a file', () => {
    const onPick = renderCard(false);
    fireEvent.change(screen.getByTestId('Upload Logo file'), {
      target: { files: [] },
    });
    expect(onPick).not.toHaveBeenCalled();
  });

  it('says it is uploading, with Upload off', () => {
    renderCard(true);
    expect(screen.getByRole('button', { name: 'Upload Logo' })).toBeDisabled();
    expect(screen.getByText('Uploading…')).toBeInTheDocument();
  });
});

describe('LivePreviewComponent', () => {
  it('uses a colour as typed, without a tint, while it is not a valid hex code', () => {
    render(
      <LivePreviewComponent
        logoUrl=""
        primaryColor="red"
        secondaryColor="blue"
      />
    );
    expect(screen.getByTestId('live-preview-primary')).toHaveStyle({
      backgroundColor: 'rgb(255, 0, 0)',
    });
  });
});
