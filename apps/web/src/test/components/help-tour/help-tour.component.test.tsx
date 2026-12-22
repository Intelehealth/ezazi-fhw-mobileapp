import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HelpTourComponent } from '../../../components/help-tour/help-tour.component';

const steps = [
  {
    content:
      'Welcome to the Doctor portal. In less than 1 min, we will show you how to check labour status and give consultation to a patient.',
  },
  {
    target: '#priority-cases',
    content:
      'These are visits that are marked as priority by health worker. Tip - Always provide consultation for priority visit table first.',
  },
  { content: 'Great job, you have completed the tour' },
];

function renderTour() {
  const onClose = vi.fn();
  render(
    <>
      <section id="priority-cases">Priority cases</section>
      <HelpTourComponent steps={steps} onClose={onClose} />
    </>
  );
  return {
    onClose,
    tour: () => screen.getByRole('dialog', { name: 'Help tour' }),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('HelpTourComponent', () => {
  it('walks through the steps with Next → and ← Back, and ends on Finish', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { onClose, tour } = renderTour();

    expect(tour()).toHaveTextContent('1/3');
    expect(tour()).toHaveTextContent(steps[0].content);
    expect(
      screen.queryByRole('button', { name: '← Back' })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    expect(tour()).toHaveTextContent('2/3');
    expect(tour()).toHaveTextContent(steps[1].content);
    /* The step's element is brought into view. */
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center' });

    fireEvent.click(screen.getByRole('button', { name: '← Back' }));
    expect(tour()).toHaveTextContent('1/3');

    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    expect(tour()).toHaveTextContent(steps[2].content);
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves with the arrow keys and ends on Escape', () => {
    const { onClose, tour } = renderTour();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(tour()).toHaveTextContent('2/3');
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(tour()).toHaveTextContent('1/3');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('shows a step whose element is missing, or whose selector is invalid, in the middle of the screen', () => {
    const onClose = vi.fn();
    render(
      <HelpTourComponent
        steps={[
          { target: '#not-on-this-page', content: 'Missing' },
          { target: '[[broken', content: 'Invalid' },
        ]}
        onClose={onClose}
      />
    );
    expect(screen.getByRole('dialog')).toHaveTextContent('Missing');
    fireEvent.click(screen.getByRole('button', { name: 'Next →' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Invalid');
  });
});
