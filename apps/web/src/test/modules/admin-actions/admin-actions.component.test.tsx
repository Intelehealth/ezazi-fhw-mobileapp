import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminActionsComponent } from '../../../modules/admin-actions/admin-actions.component';
import { useConfigStatus } from '../../../hooks/queries/useAdminConfig';
import { configStatus } from '../../fixtures/admin-config';

vi.mock('../../../hooks/queries/useAdminConfig', () => ({
  useConfigStatus: vi.fn(),
}));

function renderCards() {
  return render(
    <MemoryRouter initialEntries={['/admin-actions']}>
      <Routes>
        <Route path="/admin-actions" element={<AdminActionsComponent />} />
        <Route path="/admin-actions/:sectionId" element={<p>Section page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.mocked(useConfigStatus).mockReturnValue({
    data: configStatus([
      {
        key: 'screens.registration',
        published: true,
        lastPublish: {
          version: 3,
          publishedAt: '2026-10-28T09:00:00.000Z',
          publishedBy: 'Sakshi Patil',
        },
      },
      {
        key: 'screens.stage3',
        published: false,
        lastPublish: {
          version: 2,
          publishedAt: '2026-10-20T09:00:00.000Z',
          publishedBy: null,
        },
      },
      { key: 'screens.stage4', published: false, lastPublish: null },
    ]),
    isError: false,
  } as never);
});

describe('AdminActionsComponent', () => {
  it('shows every section with its publish state', () => {
    renderCards();
    expect(screen.getAllByRole('article')).toHaveLength(5);
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(
      screen.getByText('Version 3 on 28 Oct 2026 by Sakshi Patil')
    ).toBeInTheDocument();
    expect(screen.getByText('Unpublished changes')).toBeInTheDocument();
    expect(screen.getByText('Version 2 on 20 Oct 2026')).toBeInTheDocument();
    expect(screen.getByText('Not published yet')).toBeInTheDocument();
  });

  it('shows changes made before the first publish as unpublished changes', () => {
    vi.mocked(useConfigStatus).mockReturnValue({
      data: configStatus([
        {
          key: 'screens.registration',
          published: false,
          hasChanges: true,
          lastPublish: null,
        },
        {
          key: 'screens.stage4',
          published: false,
          hasChanges: false,
          lastPublish: null,
        },
      ]),
      isError: false,
    } as never);
    renderCards();
    expect(screen.getByText('Unpublished changes')).toBeInTheDocument();
    expect(screen.getByText('Not published yet')).toBeInTheDocument();
  });

  it("says when the publish status can't be loaded, still showing the cards", () => {
    vi.mocked(useConfigStatus).mockReturnValue({
      data: undefined,
      isError: true,
    } as never);
    renderCards();
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't load the publish status. The sections can still be modified."
    );
    expect(screen.getAllByRole('article')).toHaveLength(5);
  });

  it('filters the cards by title or description', () => {
    renderCards();
    fireEvent.change(screen.getByLabelText('Search sections'), {
      target: { value: 'newborn' },
    });
    expect(screen.getAllByRole('article')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Search sections'), {
      target: { value: 'zzz' },
    });
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByText('No section matches "zzz".')).toBeInTheDocument();
  });

  it('opens a section on Modify, White Labelling included', () => {
    renderCards();
    expect(
      screen.getByRole('button', { name: 'Modify White Labelling' })
    ).toBeEnabled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Modify Stage 3 - Delivery Details' })
    );
    expect(screen.getByText('Section page')).toBeInTheDocument();
  });
});
