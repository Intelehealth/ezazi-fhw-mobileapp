import '@/core/i18n';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { DELIVERY_TEST_IDS as ID } from '../../testIds';
import { DeliveryActionBar } from '../DeliveryActionBar';

const setup = (props: Partial<React.ComponentProps<typeof DeliveryActionBar>> = {}) => {
  const onBack = jest.fn();
  const onNext = jest.fn();
  render(<DeliveryActionBar showBack={false} onBack={onBack} onNext={onNext} nextLabelKey="delivery.next" nextDisabled={false} {...props} />);
  return { onBack, onNext };
};

describe('DeliveryActionBar', () => {
  it('shows Next alone on the first tab', () => {
    const { onNext } = setup();
    expect(screen.queryByTestId(ID.back)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('shows Back beside Continue after it, and Save on the last tab', () => {
    const { onBack, onNext } = setup({ showBack: true, nextLabelKey: 'delivery.continue' });
    fireEvent.press(screen.getByTestId(ID.back));
    expect(onBack).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('labels the last tab\'s button Save', () => {
    setup({ showBack: true, nextLabelKey: 'delivery.save' });
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
  });

  it('cannot be pressed while saving', () => {
    const { onNext } = setup({ nextDisabled: true });
    fireEvent.press(screen.getByTestId(ID.next));
    expect(onNext).not.toHaveBeenCalled();
  });
});
