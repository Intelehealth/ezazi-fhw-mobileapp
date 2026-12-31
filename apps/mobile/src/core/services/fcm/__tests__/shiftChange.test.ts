import { readShiftChange } from '../shiftChange';

describe('readShiftChange', () => {
  it('reads the receiving nurse, the nurse who shifted, and one row per patient from the three lists', () => {
    expect(
      readShiftChange({
        actionType: 'SHIFT_CHANGE',
        toHwUserUuid: 'user-1',
        assignorNurse: 'Sunita',
        patients: 'Asha,Meena',
        visitIds: 'visit-1,visit-2',
        openMrsIds: 'ID-1,ID-2',
      }),
    ).toEqual({
      toHwUserUuid: 'user-1',
      assignorNurse: 'Sunita',
      patients: [
        { name: 'Asha', openMrsId: 'ID-1', visitUuid: 'visit-1' },
        { name: 'Meena', openMrsId: 'ID-2', visitUuid: 'visit-2' },
      ],
    });
  });

  it("upper-cases the first letter of the shifting nurse's name, as the legacy does", () => {
    expect(readShiftChange({ assignorNurse: 'sunita' }).assignorNurse).toBe('Sunita');
  });

  it('gives no rows when the three lists have different lengths, as the legacy does', () => {
    expect(readShiftChange({ patients: 'Asha,Meena', visitIds: 'visit-1', openMrsIds: 'ID-1,ID-2' }).patients).toEqual(
      [],
    );
  });

  it('reads a missing or non-text field as empty, so an empty push matches no nurse', () => {
    expect(readShiftChange(undefined).toHwUserUuid).toBe('');
    expect(readShiftChange({ toHwUserUuid: { not: 'text' } }).toHwUserUuid).toBe('');
  });
});
