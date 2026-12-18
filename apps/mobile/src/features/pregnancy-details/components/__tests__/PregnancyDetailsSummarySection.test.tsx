import { fireEvent, render, screen } from '@testing-library/react-native';
import { colors } from '@/core/config/theme';
import { Text } from '@/core/ui/Text';
import { AltArrowDownIcon } from '../icons/AltArrowDownIcon';
import { PregnancyDetailsSummarySection } from '../PregnancyDetailsSummarySection';

const onToggle = jest.fn();
const onEdit = jest.fn();

const BODY = 'Dr Aditi Shekhar';
const COLLAPSE = 'Collapse Admission';
const EXPAND = 'Expand Admission';
const EDIT = 'Edit Admission';

/** The screen owns `expanded`, so a test sets it the way the screen would. */
const renderSection = (expanded: boolean) =>
  render(
    <PregnancyDetailsSummarySection
      title="Admission"
      expanded={expanded}
      onToggle={onToggle}
      onEdit={onEdit}
      editLabel="Edit"
      a11yToggleLabel={expanded ? COLLAPSE : EXPAND}
      a11yEditLabel={EDIT}
    >
      <Text>{BODY}</Text>
    </PregnancyDetailsSummarySection>,
  );

describe('PregnancyDetailsSummarySection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the title in the case it is given', () => {
    renderSection(true);

    expect(screen.getByText('Admission')).toBeTruthy();
  });

  it('renders its children while expanded', () => {
    renderSection(true);

    expect(screen.getByText(BODY)).toBeTruthy();
  });

  it('drops its children while collapsed', () => {
    renderSection(false);

    expect(screen.queryByText(BODY)).toBeNull();
  });

  it('toggles once when the header is tapped', () => {
    renderSection(true);

    fireEvent.press(screen.getByLabelText(COLLAPSE));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  // The chevron is hidden from a screen reader, so it is found by its icon.
  it('toggles once when the chevron is tapped', () => {
    renderSection(true);

    fireEvent.press(screen.UNSAFE_getByType(AltArrowDownIcon));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
  });

  // Edit sits inside the header: the tap must not also reach the toggle.
  it('edits without toggling when Edit is tapped', () => {
    renderSection(true);

    fireEvent.press(screen.getByLabelText(EDIT));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('reports its open state to assistive tech', () => {
    renderSection(false);

    expect(screen.getByLabelText(EXPAND).props.accessibilityState.expanded).toBe(false);
  });

  it('draws the Figma chevron in the primary colour', () => {
    renderSection(true);

    expect(screen.UNSAFE_getByType(AltArrowDownIcon).props.color).toBe(colors.primary);
  });
});
