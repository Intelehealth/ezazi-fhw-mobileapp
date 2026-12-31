import '@/core/i18n';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { ForgotPasswordRequestOtpScreen } from '../ForgotPasswordRequestOtpScreen';
import { usePasswordResetStore } from '@/features/auth/stores/passwordReset.store';
import { resetConfigForTests, setConfigForTests } from '@/core/config/published/testing';

const mockNavigate = jest.fn();
const mockReplace = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@/core/api/config.api', () => ({ fetchPublishedConfig: jest.fn() }));

jest.mock('@/features/auth/stores/passwordReset.store', () => ({
  usePasswordResetStore: jest.fn(),
}));

function renderScreen() {
  const navigation = { navigate: mockNavigate, replace: mockReplace, goBack: mockGoBack } as never;
  const route = { params: { origin: 'Setup' as const } } as never;
  return render(<ForgotPasswordRequestOtpScreen navigation={navigation} route={route} />);
}

describe('ForgotPasswordRequestOtpScreen', () => {
  const requestOtp = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    resetConfigForTests();
    (usePasswordResetStore as unknown as jest.Mock).mockImplementation(
      (selector: (s: { requestOtp: typeof requestOtp }) => unknown) => selector({ requestOtp }),
    );
  });

  it('renders the heading and phone field, with Send OTP disabled until a valid number is entered', () => {
    renderScreen();

    expect(screen.getByText('Forgot Password?')).toBeTruthy();
    expect(screen.getByPlaceholderText('Enter Mobile Number')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send OTP' }).props.accessibilityState.disabled).toBe(true);
  });

  it('enables Send OTP once a valid 10-digit number is entered', () => {
    renderScreen();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '9999999999');

    expect(screen.getByRole('button', { name: 'Send OTP' }).props.accessibilityState.disabled).toBe(false);
  });

  it('calls requestOtp() and replaces with ForgotPasswordVerify on success', async () => {
    requestOtp.mockResolvedValue({ ok: true, data: { message: 'sent', roles: ['Organizational: Nurse', 'Provider'] } });
    renderScreen();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '9999999999');
    fireEvent.press(screen.getByRole('button', { name: 'Send OTP' }));

    await waitFor(() =>
      expect(requestOtp).toHaveBeenCalledWith({ phoneNumber: '9999999999', countryCode: '91' }),
    );
    expect(mockReplace).toHaveBeenCalledWith('ForgotPasswordVerify', {
      phoneNumber: '9999999999',
      countryCode: '91',
      origin: 'Setup',
    });
  });

  it("uses the server's phone rule: its calling code, its length, and the code sent for the OTP", async () => {
    setConfigForTests({
      screens: {
        registration: {
          sections: [{ key: 'personal', fields: [{ key: 'mobileNumber', validation: { callingCode: '+880', minLength: 11, maxLength: 11, inputType: 'Number' } }] }],
        },
      },
    });
    requestOtp.mockResolvedValue({ ok: true, data: { message: 'sent', roles: ['Organizational: Nurse'] } });
    renderScreen();

    expect(screen.getByText('+880')).toBeTruthy();
    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '9999999999');
    expect(screen.getByRole('button', { name: 'Send OTP' }).props.accessibilityState.disabled).toBe(true);
    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '01712345678');
    fireEvent.press(screen.getByRole('button', { name: 'Send OTP' }));

    await waitFor(() => expect(requestOtp).toHaveBeenCalledWith({ phoneNumber: '01712345678', countryCode: '880' }));
  });

  it('shows the not-a-health-worker banner and does not navigate when roles lacks Organizational: Nurse', async () => {
    requestOtp.mockResolvedValue({ ok: true, data: { message: 'sent', roles: ['Provider'] } });
    renderScreen();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '9999999999');
    fireEvent.press(screen.getByRole('button', { name: 'Send OTP' }));

    expect(
      await screen.findByText('Entered mobile number is not associated with Health worker'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('treats a response with no roles as not a health worker', async () => {
    requestOtp.mockResolvedValue({ ok: true, data: { message: 'sent' } });
    renderScreen();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '9999999999');
    fireEvent.press(screen.getByRole('button', { name: 'Send OTP' }));

    expect(
      await screen.findByText('Entered mobile number is not associated with Health worker'),
    ).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('shows the network banner and does not navigate when requestOtp() fails offline', async () => {
    requestOtp.mockResolvedValue({
      ok: false,
      error: { kind: 'network', status: 0, code: undefined, message: 'Network Error' },
    });
    renderScreen();

    fireEvent.changeText(screen.getByPlaceholderText('Enter Mobile Number'), '9999999999');
    fireEvent.press(screen.getByRole('button', { name: 'Send OTP' }));

    expect(await screen.findByText('Something went wrong')).toBeTruthy();
    expect(screen.getByText('Please check your connection and try again.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('goes back when the header back button is tapped', () => {
    renderScreen();

    fireEvent.press(screen.getByRole('button', { name: 'Go back' }));

    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('caps how far the phone font size can grow the typed number', () => {
    renderScreen();

    expect(screen.getByPlaceholderText('Enter Mobile Number').props.maxFontSizeMultiplier).toBe(
      1.3,
    );
  });
});
