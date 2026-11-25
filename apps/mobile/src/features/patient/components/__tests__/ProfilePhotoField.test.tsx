import '@/core/i18n';
import { Image } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { ProfilePhotoField } from '../ProfilePhotoField';

const onPress = jest.fn();

describe('ProfilePhotoField', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the caption and opens the chooser when tapped', () => {
    render(<ProfilePhotoField onPress={onPress} />);

    expect(screen.getByText('Add a picture')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Add a picture' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  // The empty state is the registry's `person` glyph, so there is no Image
  // until a capture resolves.
  it('shows no photo until one is captured', () => {
    render(<ProfilePhotoField onPress={onPress} />);

    expect(screen.UNSAFE_queryByType(Image)).toBeNull();
  });

  // Also the guard that the cache buster below is never added unprompted:
  // this asserts the whole source object, so a stray query fails it.
  it('renders the captured file once a path is set', () => {
    render(
      <ProfilePhotoField
        onPress={onPress}
        photoPath="file:///patient-photos/abc.jpg"
      />,
    );

    const photo = screen.UNSAFE_getByType(Image);
    expect(photo.props.source).toEqual({ uri: 'file:///patient-photos/abc.jpg' });
  });

  // Coming Back from the address step onto a photo captured in an earlier
  // mount. Nothing was retaken, so there is nothing to bust.
  it('renders the bare path when no capture has happened in this mount', () => {
    render(
      <ProfilePhotoField
        onPress={onPress}
        photoPath="file:///patient-photos/abc.jpg"
        version={0}
      />,
    );

    const photo = screen.UNSAFE_getByType(Image);
    expect(photo.props.source).toEqual({ uri: 'file:///patient-photos/abc.jpg' });
  });

  // REGRESSION, 2026-11-25. The second photo never appeared. The file is named
  // from the patient uuid, so a retake rewrites the SAME path and `photoPath`
  // comes back identical — an Image whose uri has not changed is never
  // re-requested, and the uri is the cache key besides. `version` is the only
  // thing that differs between captures, so it has to reach the uri.
  it('changes the uri when the same path is captured again', () => {
    const path = 'file:///patient-photos/abc.jpg';

    render(<ProfilePhotoField onPress={onPress} photoPath={path} version={1} />);
    const first = screen.UNSAFE_getByType(Image).props.source.uri as string;

    screen.rerender(
      <ProfilePhotoField onPress={onPress} photoPath={path} version={2} />,
    );
    const second = screen.UNSAFE_getByType(Image).props.source.uri as string;

    expect(first).not.toBe(second);
    // Both still point at the one file the service wrote — the query is for
    // the image loader, and Android resolves a file uri by its path.
    expect(first.startsWith(`${path}?`)).toBe(true);
    expect(second.startsWith(`${path}?`)).toBe(true);
  });

  // Tapping again replaces; the frame has no remove control and nor does the
  // legacy, so there must be no second button here.
  it('offers no way to remove a photo once taken', () => {
    render(<ProfilePhotoField onPress={onPress} photoPath="file:///a.jpg" />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
