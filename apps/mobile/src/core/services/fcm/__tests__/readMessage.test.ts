import { readMessage } from '../readMessage';

describe('readMessage', () => {
  it('drops a push with no data, or empty data', () => {
    expect(readMessage({ notification: { title: 'T', body: 'B' } })).toEqual({ type: 'drop', why: 'no data' });
    expect(readMessage({ data: {}, notification: { title: 'T', body: 'B' } })).toEqual({ type: 'drop', why: 'no data' });
  });

  it('SHIFT_CHANGE is a patients-shifted push', () => {
    expect(readMessage({ data: { actionType: 'SHIFT_CHANGE', toHwUserUuid: 'user-1' } })).toEqual({
      type: 'patientsShifted',
    });
  });

  it('VIDEO_CALL and TEXT_CHAT wait for their screens', () => {
    expect(readMessage({ data: { actionType: 'VIDEO_CALL' } })).toEqual({ type: 'notYet', actionType: 'VIDEO_CALL' });
    expect(readMessage({ data: { actionType: 'TEXT_CHAT' } })).toEqual({ type: 'notYet', actionType: 'TEXT_CHAT' });
  });

  it('drops any other actionType', () => {
    expect(readMessage({ data: { actionType: 'SOMETHING_NEW' }, notification: { title: 'T', body: 'B' } })).toEqual({
      type: 'drop',
      why: 'unknown actionType',
    });
  });

  it('with no actionType, reads the notification block: no body, nothing to show', () => {
    expect(readMessage({ data: { any: 'x' } })).toEqual({ type: 'drop', why: 'no notification body' });
    expect(readMessage({ data: { any: 'x' }, notification: { title: 'T' } })).toEqual({
      type: 'drop',
      why: 'no notification body',
    });
  });

  it('the body INVALIDATE_OFFLINE_LOGIN is a code, not a message', () => {
    expect(readMessage({ data: { any: 'x' }, notification: { body: 'INVALIDATE_OFFLINE_LOGIN' } })).toEqual({
      type: 'offlineLoginCode',
    });
  });

  it("any other body is a server message with the push's title and body, UPDATE_MIND_MAPS included", () => {
    expect(readMessage({ data: { any: 'x' }, notification: { title: 'Ward update', body: 'Shift at 8' } })).toEqual({
      type: 'serverMessage',
      title: 'Ward update',
      body: 'Shift at 8',
    });
    expect(readMessage({ data: { any: 'x' }, notification: { title: 'T', body: 'UPDATE_MIND_MAPS' } })).toEqual({
      type: 'serverMessage',
      title: 'T',
      body: 'UPDATE_MIND_MAPS',
    });
  });

  it('a message with no title shows an empty title', () => {
    expect(readMessage({ data: { any: 'x' }, notification: { body: 'Shift at 8' } })).toEqual({
      type: 'serverMessage',
      title: '',
      body: 'Shift at 8',
    });
  });
});
