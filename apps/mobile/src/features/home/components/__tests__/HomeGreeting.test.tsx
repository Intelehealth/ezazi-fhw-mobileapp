import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { dimens } from '@/core/config/theme';
import { HomeGreeting } from '../HomeGreeting';

// The real window by default, so the tests that set no size see the jest window as before.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: jest.fn(actual.default) };
});

const windowMock = useWindowDimensions as unknown as jest.Mock;
const realWindow = windowMock.getMockImplementation();

afterEach(() => {
  windowMock.mockImplementation(realWindow);
});

const setWindow = (width: number, fontScale = 1) =>
  windowMock.mockReturnValue({ width, height: 640, scale: 2, fontScale });

const NAME = 'Payal';

describe('HomeGreeting', () => {
  it('says good morning with the name', () => {
    render(<HomeGreeting name={NAME} partOfDay="morning" />);

    expect(screen.getByText('Good morning, Payal')).toBeTruthy();
  });

  it('says good afternoon with the name', () => {
    render(<HomeGreeting name={NAME} partOfDay="afternoon" />);

    expect(screen.getByText('Good afternoon, Payal')).toBeTruthy();
  });

  it('says good evening with the name', () => {
    render(<HomeGreeting name={NAME} partOfDay="evening" />);

    expect(screen.getByText('Good evening, Payal')).toBeTruthy();
  });

  it('reports the header role', () => {
    render(<HomeGreeting name={NAME} partOfDay="afternoon" />);

    expect(screen.getByRole('header')).toBeTruthy();
  });

  it('draws the greeting in Lato Black', () => {
    render(<HomeGreeting name={NAME} partOfDay="afternoon" />);

    const style = StyleSheet.flatten(screen.getByText('Good afternoon, Payal').props.style) as {
      fontFamily?: string;
    };
    expect(style.fontFamily).toBe('Lato_900Black');
  });

  it('uses the phone line height on a 360 dp phone', () => {
    setWindow(360);
    render(<HomeGreeting name={NAME} partOfDay="afternoon" />);

    const style = StyleSheet.flatten(screen.getByText('Good afternoon, Payal').props.style) as {
      lineHeight?: number;
    };
    expect(style.lineHeight).toBe(dimens.homeGreetingLineHeight.phone);
  });

  it('gives the greeting room for the tails of g, y and the comma', () => {
    setWindow(360);
    render(<HomeGreeting name={NAME} partOfDay="morning" />);

    const style = StyleSheet.flatten(screen.getByText('Good morning, Payal').props.style) as {
      fontSize: number;
      lineHeight: number;
    };
    expect(style.lineHeight / style.fontSize).toBeGreaterThanOrEqual(1.2);
  });
});
