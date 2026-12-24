import '@/core/i18n';
import { render, screen } from '@testing-library/react-native';
import { HomeGreeting } from '../HomeGreeting';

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
});
