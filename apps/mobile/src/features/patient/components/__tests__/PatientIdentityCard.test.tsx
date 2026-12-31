import '@/core/i18n';
import { Image, useWindowDimensions } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { AppIcon } from '@/core/ui/icons';
import { PatientIdentityCard } from '../PatientIdentityCard';
import { NO_VALUE } from '../SummaryField';

// The real window by default (jest's: 750 wide, font scale 2); a test may set the normal font size.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

/** Jest's own window (750 wide) at the phone's normal font size. */
const setNormalFontSize = () =>
  windowMock.mockReturnValue({ width: 750, height: 1334, scale: 2, fontScale: 1 });

const NAME = 'Shravani Manish Lande';
const PHOTO = 'file:///patient-photos/abc.jpg';

describe('PatientIdentityCard', () => {
  it('renders the name', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

    expect(screen.getByText(NAME)).toBeTruthy();
  });

  /**
   * openmrs_id is null until a push returns one, and
   * the caller passes the literal "N/A" meanwhile. The component must draw it
   * like any other id — no branch, no hidden line, no placeholder of its own.
   */
  it('renders the unavailable id as given', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

    expect(screen.getByText('N/A')).toBeTruthy();
  });

  it('renders a real id as given', () => {
    render(<PatientIdentityCard name={NAME} patientId="ID-A2309" photoPath={null} />);

    expect(screen.getByText('ID-A2309')).toBeTruthy();
  });

  // Asserts the whole source object, so a stray cache-buster query fails it.
  // With no version there is nothing to bust, so the path goes on bare.
  it('renders the bare photo path when there is one', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={PHOTO} />);

    expect(screen.UNSAFE_getByType(Image).props.source).toEqual({ uri: PHOTO });
  });

  describe('the photo version', () => {
    const VERSION = '2026-12-08T10:00:00.000+0530';

    it('adds the version to the uri when there is one', () => {
      render(
        <PatientIdentityCard
          name={NAME}
          patientId="N/A"
          photoPath={PHOTO}
          photoVersion={VERSION}
        />,
      );

      expect(screen.UNSAFE_getByType(Image).props.source).toEqual({
        uri: `${PHOTO}?v=${encodeURIComponent(VERSION)}`,
      });
    });

    // A retake on an edit keeps the same path, so the version is the only
    // thing that tells Image to reload.
    it('a new version changes the uri', () => {
      const card = (version: string) => (
        <PatientIdentityCard
          name={NAME}
          patientId="N/A"
          photoPath={PHOTO}
          photoVersion={version}
        />
      );
      render(card(VERSION));
      const before = screen.UNSAFE_getByType(Image).props.source.uri as string;

      screen.rerender(card('2026-12-09T11:30:00.000+0530'));

      expect(screen.UNSAFE_getByType(Image).props.source.uri).not.toBe(before);
    });
  });

  /**
   * The circle used to draw the grey `person` glyph for every patient without
   * a photo, which is most of them; it draws their initials now and the glyph
   * has become the fallback's fallback.
   */
  describe('when there is no photo', () => {
    it('draws no Image at all', () => {
      render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

      expect(screen.UNSAFE_queryByType(Image)).toBeNull();
    });

    // First and last only. A middle name is not in it — "SL", never "SML".
    it('draws the first and last initials, and not the middle one', () => {
      render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

      expect(screen.getByText('SL')).toBeTruthy();
      expect(screen.queryByText('SML')).toBeNull();
    });

    it('draws one letter for a single-word name', () => {
      render(<PatientIdentityCard name="Asha" patientId="N/A" photoPath={null} />);

      expect(screen.getByText('A')).toBeTruthy();
    });

    it('upper-cases a name that was stored lower-case', () => {
      render(<PatientIdentityCard name="asha patil" patientId="N/A" photoPath={null} />);

      expect(screen.getByText('AP')).toBeTruthy();
    });

    /**
     * `Array.from(part)[0]`, never `part[0]`. A Devanagari or emoji first
     * letter can be a surrogate pair, and indexing by position would hand the
     * circle half a character. Comparing against the whole code point is what
     * catches that — a lone surrogate is not equal to it.
     */
    it('keeps a non-Latin first letter whole', () => {
      render(<PatientIdentityCard name="अशा पाटील" patientId="N/A" photoPath={null} />);

      expect(screen.getByText('अप')).toBeTruthy();
    });

    it('keeps an astral first character whole', () => {
      render(<PatientIdentityCard name="𐌀sha Patil" patientId="N/A" photoPath={null} />);

      // One code point, two UTF-16 units. `part[0]` would give the high
      // surrogate on its own and this would read a replacement box instead.
      expect(screen.getByText('𐌀P')).toBeTruthy();
    });

    // A wide pair at a large font size is wider than the tablet circle, which clips.
    it('keeps the initials on one line and lets them shrink to fit', () => {
      render(<PatientIdentityCard name="Wanda Wills" patientId="N/A" photoPath={null} />);

      const letters = screen.getByText('WW');

      expect(letters.props.numberOfLines).toBe(1);
      expect(letters.props.adjustsFontSizeToFit).toBe(true);
    });

    it('keeps the initials at full size at the normal font size', () => {
      setNormalFontSize();
      render(<PatientIdentityCard name="Wanda Wills" patientId="N/A" photoPath={null} />);

      expect(screen.getByText('WW').props.adjustsFontSizeToFit).toBe(false);
    });

    /**
     * The glyph is still there for the one case initials cannot cover: a read
     * that came back with no row at all.
     *
     * THE GLYPH ITSELF IS WHAT THIS ASSERTS, and that is the whole point. The
     * dash on the name line and the absent Image are both true whether or not
     * the circle draws anything — they are already pinned two blocks down and
     * at the top of this file. Without the first line below, deleting the
     * glyph branch and returning nothing in its place leaves this file green
     * while the circle renders empty for exactly the state it exists for.
     */
    it('falls back to the person glyph when there is no name either', () => {
      render(<PatientIdentityCard name={undefined} patientId="N/A" photoPath={null} />);

      expect(screen.UNSAFE_getByType(AppIcon).props.name).toBe('person');
      expect(screen.queryByText(NO_VALUE)).toBeTruthy();
      expect(screen.UNSAFE_queryByType(Image)).toBeNull();
    });

    // The other half of that branch. Without it, a card that drew the glyph
    // AND the initials together would pass every other case in this file.
    it('draws no glyph when it has initials to draw', () => {
      render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={null} />);

      expect(screen.UNSAFE_queryByType(AppIcon)).toBeNull();
    });
  });

  /**
   * The card takes the row's name straight through, so an absent one is the
   * card's own empty state — the same mark SummaryField draws. Neither screen
   * carries a helper to feed this prop.
   */
  describe('the name line', () => {
    it('draws the dash when there is no name', () => {
      render(<PatientIdentityCard name={undefined} patientId="N/A" photoPath={null} />);

      expect(screen.getByText(NO_VALUE)).toBeTruthy();
    });

    it('draws the dash for an empty name', () => {
      render(<PatientIdentityCard name="" patientId="N/A" photoPath={null} />);

      expect(screen.getByText(NO_VALUE)).toBeTruthy();
    });
  });

  // The card is a display, not a control. It carried a chevron until
  // 2026-12-06, taken from an empty Figma layer that was named `chevron-down`
  // and drew nothing; neither frame has ever shown one. This case is what
  // keeps a tappable affordance from arriving without a design behind it.
  it('offers nothing to tap', () => {
    render(<PatientIdentityCard name={NAME} patientId="N/A" photoPath={PHOTO} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
