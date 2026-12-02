import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from '@/core/ui/Text';
import { SummarySection } from '../SummarySection';

const onToggle = jest.fn();
const onEdit = jest.fn();

const BODY = 'Shravani Manish Lande';
const COLLAPSE = 'Collapse Personal Details';
const EXPAND = 'Expand Personal Details';
const EDIT = 'Edit Personal Details';

/** The screen owns `expanded`, so a test sets it the way the screen would. */
const renderSection = (expanded: boolean) =>
  render(
    <SummarySection
      title="Personal Details"
      expanded={expanded}
      onToggle={onToggle}
      onEdit={onEdit}
      editLabel="Edit"
      a11yToggleLabel={expanded ? COLLAPSE : EXPAND}
      a11yEditLabel={EDIT}
    >
      <Text>{BODY}</Text>
    </SummarySection>,
  );

describe('SummarySection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // The string table stores title case; the shouting is `textTransform`.
  it('renders the title in the case it is given', () => {
    renderSection(true);

    expect(screen.getByText('Personal Details')).toBeTruthy();
  });

  it('renders its children while expanded', () => {
    renderSection(true);

    expect(screen.getByText(BODY)).toBeTruthy();
  });

  // Unmounted, not hidden. A collapsed card must not leave a patient's name
  // in the tree for a screen reader to walk into.
  it('drops its children while collapsed', () => {
    renderSection(false);

    expect(screen.queryByText(BODY)).toBeNull();
  });

  it('toggles once when the header is tapped', () => {
    renderSection(true);

    fireEvent.press(screen.getByLabelText(COLLAPSE));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  /**
   * Edit sits INSIDE the header, so the one way this can break is the tap
   * reaching both handlers — the user asks to edit and the card shuts under
   * their finger. Both assertions matter; the second is the whole point.
   */
  it('edits without toggling when Edit is tapped', () => {
    renderSection(true);

    fireEvent.press(screen.getByLabelText(EDIT));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('reports its open state to assistive tech', () => {
    renderSection(true);
    expect(screen.getByLabelText(COLLAPSE).props.accessibilityState.expanded).toBe(true);

    screen.rerender(
      <SummarySection
        title="Personal Details"
        expanded={false}
        onToggle={onToggle}
        onEdit={onEdit}
        editLabel="Edit"
        a11yToggleLabel={EXPAND}
        a11yEditLabel={EDIT}
      >
        <Text>{BODY}</Text>
      </SummarySection>,
    );

    expect(screen.getByLabelText(EXPAND).props.accessibilityState.expanded).toBe(false);
  });

  // Decision 3 of the plan: Edit is a live control with no destination until
  // Part C. It renders normally and is never disabled, so no `disabled` prop
  // exists to be left behind once the gap closes.
  it('leaves Edit enabled', () => {
    renderSection(true);

    expect(screen.getByLabelText(EDIT).props.accessibilityState?.disabled).toBeFalsy();
  });
});
