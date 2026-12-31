import { waitFor } from '@testing-library/react-native';

import {
  commitPhoto,
  deletePatientPhoto,
  discardCapturedPhoto,
  isCapturedPhoto,
} from '@/core/services/photo';
import { newUuid } from '@/core/db/uuid';
import { useAuthStore } from '@/core/session/auth.store';
import { syncForeground } from '@/core/sync/syncUtils';
import { logger } from '@/core/utils/logger';

import { loadRegistrationDraft } from '../../data/patientSummary.repository';
import { saveRegistration } from '../../data/registration.repository';

import {
  useRegistrationDraftStore,
  type AddressDraft,
  type PersonalDraft,
} from '../registrationDraft.store';

jest.mock('@/core/services/photo', () => ({
  commitPhoto: jest.fn(),
  deletePatientPhoto: jest.fn().mockResolvedValue(undefined),
  discardCapturedPhoto: jest.fn().mockResolvedValue(undefined),
  isCapturedPhoto: jest.fn(),
}));

jest.mock('@/core/db/uuid', () => ({
  newUuid: jest.fn(),
}));

// Mocked so a failed save does not print [ERROR] through a green suite, and so
// what gets logged can be asserted — a failed write leaves no other trace.
jest.mock('@/core/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// The write itself is mocked, because these tests are about what the STORE does
// with a result, not about what the repository returns. The repository has its
// own tests against a real database.
jest.mock('../../data/registration.repository', () => ({
  saveRegistration: jest.fn(),
}));

jest.mock('../../data/patientSummary.repository', () => ({
  loadRegistrationDraft: jest.fn(),
}));

jest.mock('@/core/sync/syncUtils', () => ({
  syncForeground: jest.fn(),
}));

const mintedUuid = newUuid as jest.MockedFunction<typeof newUuid>;
const deletePhoto = deletePatientPhoto as jest.MockedFunction<typeof deletePatientPhoto>;
const discardCapture = discardCapturedPhoto as jest.MockedFunction<typeof discardCapturedPhoto>;
const commit = commitPhoto as jest.MockedFunction<typeof commitPhoto>;
const isCaptured = isCapturedPhoto as jest.MockedFunction<typeof isCapturedPhoto>;
const save = saveRegistration as jest.MockedFunction<typeof saveRegistration>;
const loadDraft = loadRegistrationDraft as jest.MockedFunction<typeof loadRegistrationDraft>;
const sync = syncForeground as jest.MockedFunction<typeof syncForeground>;

// Raw uuid literals are banned under src/ by eslint's NO_RAW_UUID rule, which
// excludes src/**/__tests__/** — exactly so a test can name one.
const FIRST_UUID = '6f3c1b2a-0d5e-4a87-9c11-2b7f8e4d6a30';
const SECOND_UUID = 'c0ffee00-1111-4222-8333-444455556666';
const EXISTING_PATIENT = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

/** Where commitPhoto says it moved the capture to. */
const SAVED_PHOTO = 'file:///document/patient-photos/saved.jpg';

const PERSONAL: PersonalDraft = {
  firstName: 'Asha',
  middleName: '',
  lastName: 'Patil',
  dateOfBirth: '1998-04-28',
  age: '28',
  mobileNumber: '9876543210',
  alternateMobileNumber: '',
  photoPath: 'file:///document/patient-photos/x.jpg',
};

const ADDRESS: AddressDraft = {
  state: 'Maharashtra',
  district: 'Pune',
  village: 'Sinnar',
  addressLine1: '12 Market Road',
  addressLine2: '',
  postalCode: '411038',
};

const store = () => useRegistrationDraftStore.getState();

beforeEach(() => {
  jest.clearAllMocks();
  mintedUuid.mockReturnValue(FIRST_UUID);
  // Zustand state is module-global and survives between tests.
  useRegistrationDraftStore.setState({
    mode: 'create',
    patientUuid: null,
    personal: null,
    address: null,
    editOrigin: null,
    startedAt: null,
    isSaving: false,
    endAfterSave: false,
  });
});

describe('startRegistration', () => {
  it('mints a uuid on create', () => {
    store().startRegistration({ mode: 'create' });

    expect(store().patientUuid).toBe(FIRST_UUID);
    expect(store().mode).toBe('create');
  });

  it('does NOT re-mint on a second create call', () => {
    store().startRegistration({ mode: 'create' });
    mintedUuid.mockReturnValue(SECOND_UUID);

    store().startRegistration({ mode: 'create' });

    // Idempotent by decision. A fresh uuid here orphans the photo already
    // captured under the first one — nothing would be able to name it again.
    expect(store().patientUuid).toBe(FIRST_UUID);
    expect(mintedUuid).toHaveBeenCalledTimes(1);
  });

  it('keeps the half already captured when called a second time', () => {
    store().startRegistration({ mode: 'create' });
    store().setPersonal(PERSONAL);

    store().startRegistration({ mode: 'create' });

    expect(store().personal).toEqual(PERSONAL);
  });

  it('adopts the given uuid on edit and mints nothing', () => {
    store().startRegistration({ mode: 'edit', patientUuid: EXISTING_PATIENT });

    expect(store().patientUuid).toBe(EXISTING_PATIENT);
    expect(store().mode).toBe('edit');
    expect(mintedUuid).not.toHaveBeenCalled();
  });

  it('resets on edit even when a registration is already in flight', () => {
    store().startRegistration({ mode: 'create' });
    store().setPersonal(PERSONAL);

    store().startRegistration({ mode: 'edit', patientUuid: EXISTING_PATIENT });

    // Re-entering edit for a DIFFERENT patient must adopt that patient's
    // uuid, so unlike create this is not idempotent.
    expect(store().patientUuid).toBe(EXISTING_PATIENT);
    expect(store().personal).toBeNull();
  });

  it('changes nothing when a create call arrives during an edit', () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });
    store().startEditing(EXISTING_PATIENT, 'PatientRegistered');

    // Step 1's mount makes this call during a personal-section edit.
    store().startRegistration({ mode: 'create' });

    expect(store()).toMatchObject({
      mode: 'edit',
      patientUuid: EXISTING_PATIENT,
      editOrigin: 'PatientRegistered',
      personal: PERSONAL,
      address: ADDRESS,
    });
    expect(mintedUuid).not.toHaveBeenCalled();
  });

  it('starts fresh on a create call after an edit was discarded', async () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });
    store().startEditing(EXISTING_PATIENT, 'PatientRegistered');
    await store().discardRegistration();
    mintedUuid.mockReturnValue(SECOND_UUID);

    store().startRegistration({ mode: 'create' });

    expect(store()).toMatchObject({
      mode: 'create',
      patientUuid: SECOND_UUID,
      editOrigin: null,
    });
  });
});

describe('startEditing', () => {
  it('opens the patient for editing', () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });

    const opened = store().startEditing(EXISTING_PATIENT, 'PatientRegistered');

    expect(opened).toBe(true);
    expect(store()).toMatchObject({
      mode: 'edit',
      patientUuid: EXISTING_PATIENT,
      editOrigin: 'PatientRegistered',
      personal: PERSONAL,
      address: ADDRESS,
      startedAt: null,
    });
  });

  // A flag left on would end the first failed edit save while the edit screen is still open.
  it('opens the edit with endAfterSave off', () => {
    useRegistrationDraftStore.setState({ endAfterSave: true });
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });

    store().startEditing(EXISTING_PATIENT, 'PatientRegistered');

    expect(store().endAfterSave).toBe(false);
  });

  it('returns false and touches nothing when there is no such patient', () => {
    loadDraft.mockReturnValue(null);
    const before = store();

    const opened = store().startEditing(EXISTING_PATIENT, 'PatientRegistered');

    expect(opened).toBe(false);
    expect(store()).toBe(before);
  });

  it('returns false, touches nothing, and logs the error only when the read throws', () => {
    loadDraft.mockImplementationOnce(() => {
      throw new Error('disk I/O error');
    });
    const before = store();

    const opened = store().startEditing(EXISTING_PATIENT, 'PatientRegistered');

    expect(opened).toBe(false);
    expect(store()).toBe(before);
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect((logger.error as jest.Mock).mock.calls[0]).toHaveLength(2);
  });
});

describe('setPersonal and setAddress', () => {
  it('keeps the two halves separate', () => {
    store().startRegistration({ mode: 'create' });

    store().setPersonal(PERSONAL);
    store().setAddress(ADDRESS);

    expect(store().personal).toEqual(PERSONAL);
    expect(store().address).toEqual(ADDRESS);
  });

  it('replaces a half rather than merging it', () => {
    store().startRegistration({ mode: 'create' });
    store().setPersonal(PERSONAL);

    store().setPersonal({ ...PERSONAL, firstName: 'Meera', photoPath: null });

    expect(store().personal?.firstName).toBe('Meera');
    expect(store().personal?.photoPath).toBeNull();
  });
});

describe('discardRegistration', () => {
  it('deletes the photo keyed on the uuid', async () => {
    store().startRegistration({ mode: 'create' });

    await store().discardRegistration();

    expect(deletePhoto).toHaveBeenCalledWith(FIRST_UUID);
  });

  it('deletes the photo even when no personal half was ever saved', async () => {
    store().startRegistration({ mode: 'create' });
    // The commonest abandon: a photo is taken on step 1, then the user closes
    // before Continue, so setPersonal never ran and personal is still null. A
    // path-based delete would find nothing and leave the file behind.
    expect(store().personal).toBeNull();

    await store().discardRegistration();

    expect(deletePhoto).toHaveBeenCalledWith(FIRST_UUID);
  });

  it('clears everything', async () => {
    store().startRegistration({ mode: 'edit', patientUuid: EXISTING_PATIENT });
    store().setPersonal(PERSONAL);
    store().setAddress(ADDRESS);

    await store().discardRegistration();

    expect(store().patientUuid).toBeNull();
    expect(store().personal).toBeNull();
    expect(store().address).toBeNull();
    expect(store().mode).toBe('create');
  });

  it('does not call the photo service when there is no uuid', async () => {
    await store().discardRegistration();

    expect(deletePhoto).not.toHaveBeenCalled();
    expect(discardCapture).not.toHaveBeenCalled();
  });

  it('discards the capture keyed on the uuid', async () => {
    store().startRegistration({ mode: 'create' });

    await store().discardRegistration();

    expect(discardCapture).toHaveBeenCalledWith(FIRST_UUID);
  });

  it('never deletes the saved photo on an edit', async () => {
    store().startRegistration({ mode: 'edit', patientUuid: EXISTING_PATIENT });

    await store().discardRegistration();

    // That uuid is a registered patient. Deleting the saved file would remove
    // their picture while the database still points at it.
    expect(discardCapture).toHaveBeenCalledWith(EXISTING_PATIENT);
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('clears the origin on a discard', async () => {
    useRegistrationDraftStore.setState({
      mode: 'edit',
      patientUuid: EXISTING_PATIENT,
      personal: PERSONAL,
      address: ADDRESS,
      editOrigin: 'PatientRegistered',
    });

    await store().discardRegistration();

    expect(store().editOrigin).toBeNull();
  });

  it('mints a fresh uuid on the next create, because the old one is gone', async () => {
    store().startRegistration({ mode: 'create' });
    await store().discardRegistration();
    mintedUuid.mockReturnValue(SECOND_UUID);

    store().startRegistration({ mode: 'create' });

    expect(store().patientUuid).toBe(SECOND_UUID);
  });
});

describe('discardRegistration, clear first', () => {
  it('clears the draft before the photo deletes finish', async () => {
    store().startRegistration({ mode: 'create' });

    const ending = store().discardRegistration();

    expect(store().patientUuid).toBeNull();
    await ending;
    expect(discardCapture).toHaveBeenCalledWith(FIRST_UUID);
    expect(deletePhoto).toHaveBeenCalledWith(FIRST_UUID);
  });

  it('a registration started at once keeps its new uuid', async () => {
    store().startRegistration({ mode: 'create' });
    const ending = store().discardRegistration();
    mintedUuid.mockReturnValue(SECOND_UUID);

    store().startRegistration({ mode: 'create' });
    await ending;

    expect(store().patientUuid).toBe(SECOND_UUID);
    // The old clean-up named only the old uuid, never the new one.
    expect(discardCapture.mock.calls).toEqual([[FIRST_UUID]]);
    expect(deletePhoto.mock.calls).toEqual([[FIRST_UUID]]);
  });
});

describe('endIfScreensGone', () => {
  it('does nothing when no draft is held', () => {
    store().endIfScreensGone();

    expect(discardCapture).not.toHaveBeenCalled();
    expect(deletePhoto).not.toHaveBeenCalled();
    expect(store().endAfterSave).toBe(false);
  });

  it('ends a new-patient draft and deletes its files', async () => {
    store().startRegistration({ mode: 'create' });

    store().endIfScreensGone();

    expect(store().patientUuid).toBeNull();
    await waitFor(() => expect(deletePhoto).toHaveBeenCalledWith(FIRST_UUID));
    expect(discardCapture).toHaveBeenCalledWith(FIRST_UUID);
  });

  it('ends an edit draft and never deletes the saved photo', async () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });
    store().startEditing(EXISTING_PATIENT, 'PatientProfile');

    store().endIfScreensGone();

    expect(store().mode).toBe('create');
    expect(store().patientUuid).toBeNull();
    await waitFor(() => expect(discardCapture).toHaveBeenCalledWith(EXISTING_PATIENT));
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('ends a leftover half with no uuid', () => {
    useRegistrationDraftStore.setState({ personal: PERSONAL });

    store().endIfScreensGone();

    expect(store().personal).toBeNull();
  });

  it('ends a leftover address half with no uuid', () => {
    useRegistrationDraftStore.setState({ address: ADDRESS });

    store().endIfScreensGone();

    expect(store().address).toBeNull();
  });

  it('opens the next Add patient as a new patient after an edit was left behind', () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });
    store().startEditing(EXISTING_PATIENT, 'PatientProfile');

    store().endIfScreensGone();
    mintedUuid.mockReturnValue(SECOND_UUID);
    store().startRegistration({ mode: 'create' });

    expect(store().mode).toBe('create');
    expect(store().patientUuid).toBe(SECOND_UUID);
    expect(store().personal).toBeNull();
  });
});

describe('the session ending', () => {
  it('clears the draft when the session ends', async () => {
    useAuthStore.setState({ status: 'authenticated' });
    store().startRegistration({ mode: 'create' });

    useAuthStore.setState({ status: 'needsLogin' });

    // The discard clears the draft before its first await, so this passes on the
    // first check. Only the photo deletes after the clear run unawaited.
    await waitFor(() => expect(store().patientUuid).toBeNull());
  });

  it('leaves the draft alone on any other status change', () => {
    useAuthStore.setState({ status: 'unknown' });
    store().startRegistration({ mode: 'create' });

    useAuthStore.setState({ status: 'needsLogin' });

    // The discard's first step is synchronous, so a call it never made shows
    // here at once.
    expect(discardCapture).not.toHaveBeenCalled();
    expect(store().patientUuid).toBe(FIRST_UUID);
  });

  it('waits for a running save before it ends the draft', async () => {
    useAuthStore.setState({ status: 'authenticated' });
    let finishTheWrite: () => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishTheWrite = resolve;
      }),
    );
    // Set here: the beforeEach that sets these belongs to the submitRegistration describe.
    isCaptured.mockReturnValue(true);
    commit.mockResolvedValue(SAVED_PHOTO);
    sync.mockResolvedValue(undefined);
    store().startRegistration({ mode: 'create' });
    store().setPersonal(PERSONAL);
    store().setAddress(ADDRESS);

    const saving = store().submitRegistration();
    useAuthStore.setState({ status: 'needsLogin' });

    expect(store().patientUuid).toBe(FIRST_UUID);
    expect(deletePhoto).not.toHaveBeenCalled();

    finishTheWrite();
    await saving;

    expect(store().patientUuid).toBeNull();
    expect(deletePhoto).not.toHaveBeenCalled();
  });
});

/**
 * Save — what the address screen's Register Patient (and an edit's Save)
 * relies on the store to do.
 */
describe('submitRegistration', () => {
  /** A complete draft, the state the screen is in when Save is tapped. */
  const readyToSave = () => {
    store().startRegistration({ mode: 'create' });
    store().setPersonal(PERSONAL);
    store().setAddress(ADDRESS);
  };

  beforeEach(() => {
    // clearAllMocks keeps implementations, but this one is overridden per test,
    // so it is re-stated rather than set once at the mock.
    save.mockResolvedValue(undefined);
    isCaptured.mockReturnValue(true);
    commit.mockResolvedValue(SAVED_PHOTO);
    sync.mockResolvedValue(undefined);
  });

  it('hands the repository the whole draft, with the nulls resolved', async () => {
    readyToSave();

    await store().submitRegistration();

    expect(save).toHaveBeenCalledWith({
      mode: 'create',
      patientUuid: FIRST_UUID,
      // Stamped by startRegistration, not by the caller — asserted as a shape
      // rather than a value, since it is the clock at the moment of entry.
      startedAt: expect.any(String) as unknown as string,
      personal: PERSONAL,
      address: ADDRESS,
      photo: { path: SAVED_PHOTO, savedAt: expect.any(String) as unknown as string },
    });
  });

  it('hands over no photo when none was taken', async () => {
    isCaptured.mockReturnValue(false);
    readyToSave();

    await store().submitRegistration();

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ photo: null }));
    expect(commit).not.toHaveBeenCalled();
  });

  it('moves the photo into place before it saves', async () => {
    readyToSave();

    await store().submitRegistration();

    expect(isCaptured).toHaveBeenCalledWith(PERSONAL.photoPath, FIRST_UUID);
    expect(commit).toHaveBeenCalledWith(FIRST_UUID);
    expect(commit.mock.invocationCallOrder[0]).toBeLessThan(save.mock.invocationCallOrder[0]);
  });

  it('reports failed and keeps the draft when the move fails', async () => {
    commit.mockRejectedValue(new Error('EBUSY'));
    readyToSave();

    const result = await store().submitRegistration();

    // Move first, then write: a failed move writes nothing, and the user can
    // tap Save again.
    expect(result).toEqual({ ok: false, reason: 'failed' });
    expect(save).not.toHaveBeenCalled();
    expect(store().personal).toEqual(PERSONAL);
    expect(store().isSaving).toBe(false);
  });

  it('stamps startedAt when the registration begins, not when it is saved', () => {
    store().startRegistration({ mode: 'create' });

    // It is the value of the patientRegistrationStartDateTime attribute. The
    // legacy stamps it on the Privacy Notice screen, which this port skips,
    // so entry to the flow is the moment that owns it.
    expect(store().startedAt).toEqual(expect.any(String));
  });

  it('stamps startedAt in UTC as yyyy-MM-dd HH:mm:ss, as the legacy', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-15T04:30:00.000Z'));
    store().startRegistration({ mode: 'create' });
    jest.useRealTimers();

    // PrivacyNoticeActivity.java:113 stamps UTC_FORMAT (Arpan, 2026-12-15).
    expect(store().startedAt).toBe('2026-12-15 04:30:00');
  });

  it('clears startedAt on discard, with the rest of the draft', async () => {
    store().startRegistration({ mode: 'create' });

    await store().discardRegistration();

    expect(store().startedAt).toBeNull();
  });

  it('clears the draft and returns the uuid on success', async () => {
    readyToSave();

    const result = await store().submitRegistration();

    expect(result).toEqual({ ok: true, patientUuid: FIRST_UUID });

    // Cleared on SUCCESS, not only on discard. A real patient's name, date of
    // birth and phone numbers must not sit in a module-global store for the
    // rest of the session.
    expect(store().patientUuid).toBeNull();
    expect(store().personal).toBeNull();
    expect(store().address).toBeNull();
    expect(store().isSaving).toBe(false);
  });

  it('clears the origin on a successful save', async () => {
    readyToSave();
    useRegistrationDraftStore.setState({ editOrigin: 'PatientRegistered' });

    await store().submitRegistration();

    expect(store().editOrigin).toBeNull();
  });

  // Left in edit, the next Add patient would keep the cleared edit and refuse to save.
  it('puts the draft back in create mode after an edit saves', async () => {
    loadDraft.mockReturnValue({ personal: PERSONAL, address: ADDRESS });
    store().startEditing(EXISTING_PATIENT, 'PatientRegistered');

    await store().submitRegistration();

    expect(store().mode).toBe('create');
  });

  it('returns the uuid even though the draft no longer holds it', async () => {
    readyToSave();

    const result = await store().submitRegistration();

    // The whole reason the result carries it: by the time the screen reads
    // the result, the store has nothing left to read it from.
    expect(result).toEqual({ ok: true, patientUuid: FIRST_UUID });
    expect(store().patientUuid).toBeNull();
  });

  it('returns failed and KEEPS the draft when the repository rejects', async () => {
    save.mockRejectedValueOnce(new Error('disk is full'));
    readyToSave();

    const result = await store().submitRegistration();

    expect(result).toEqual({ ok: false, reason: 'failed' });

    // The user is still on the form and can tap Save again. Clearing here
    // would lose a registration that was never written.
    expect(store().patientUuid).toBe(FIRST_UUID);
    expect(store().personal).toEqual(PERSONAL);
    expect(store().address).toEqual(ADDRESS);
    expect(store().isSaving).toBe(false);
  });

  it('logs a failure without logging the draft', async () => {
    save.mockRejectedValueOnce(new Error('disk is full'));
    readyToSave();

    await store().submitRegistration();

    const calls = (logger.error as jest.Mock).mock.calls;

    // Two arguments, a fixed message and the error — the structural version of
    // "the error only". A third argument is how the draft would get in.
    expect(calls).toHaveLength(1);
    expect(calls[0]).toHaveLength(2);
    expect(calls[0][0]).toBe('[Registration] Save failed');
    expect(calls[0][1]).toBeInstanceOf(Error);

    // And the same claim again by inspection, because everything in the draft
    // is patient data. An Error serialises to `{}` on its own, so the replacer
    // is what makes this read the message rather than silently passing.
    const logged = JSON.stringify(calls, (_key, value) =>
      value instanceof Error ? value.message : value,
    );

    expect(logged).toContain('disk is full');
    expect(logged).not.toContain(PERSONAL.firstName);
    expect(logged).not.toContain(PERSONAL.mobileNumber);
    expect(logged).not.toContain(ADDRESS.village);
  });

  it('does not call the repository twice while a save is in flight', async () => {
    let finishTheWrite: () => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishTheWrite = resolve;
      }),
    );
    readyToSave();

    const first = store().submitRegistration();
    const second = await store().submitRegistration();

    // `patientUuid` is a fixed primary key, so a second write is a PK
    // collision, not a duplicate patient: it fails, the screen says "could not
    // save", and the patient was in fact registered.
    expect(save).toHaveBeenCalledTimes(1);
    expect(second).toEqual({ ok: false, reason: 'busy' });

    finishTheWrite();

    await expect(first).resolves.toEqual({ ok: true, patientUuid: FIRST_UUID });
  });

  it('leaves the draft alone when it refuses a second call', async () => {
    let finishTheWrite: () => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishTheWrite = resolve;
      }),
    );
    readyToSave();

    const first = store().submitRegistration();
    await store().submitRegistration();

    // `busy` is the call that did nothing — it must not clear, not log and
    // not disturb the save already running.
    expect(store().personal).toEqual(PERSONAL);
    expect(store().isSaving).toBe(true);
    expect(logger.error).not.toHaveBeenCalled();

    finishTheWrite();
    await first;
  });

  it('is in flight only while the write is running', async () => {
    let finishTheWrite: () => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishTheWrite = resolve;
      }),
    );
    readyToSave();

    expect(store().isSaving).toBe(false);

    const first = store().submitRegistration();

    // Set SYNCHRONOUSLY, before the first await — the footer button is
    // disabled off this, and a flag set one tick late is a flag the second
    // tap gets past.
    expect(store().isSaving).toBe(true);

    finishTheWrite();
    await first;

    expect(store().isSaving).toBe(false);
  });

  it('refuses an incomplete draft without calling the repository', async () => {
    // Unreachable through the UI: step 2 is only arrived at through step 1's
    // Continue. Checked because the repository takes all four as non-null.
    store().startRegistration({ mode: 'create' });

    const result = await store().submitRegistration();

    expect(result).toEqual({ ok: false, reason: 'failed' });
    expect(save).not.toHaveBeenCalled();
    expect(store().patientUuid).toBe(FIRST_UUID);
  });

  it('syncs after a create that saves', async () => {
    readyToSave();

    await store().submitRegistration();

    expect(sync).toHaveBeenCalledTimes(1);
    expect(sync.mock.invocationCallOrder[0]).toBeGreaterThan(save.mock.invocationCallOrder[0]);
  });

  it('syncs after an edit that saves', async () => {
    store().startRegistration({ mode: 'edit', patientUuid: EXISTING_PATIENT });
    store().setPersonal(PERSONAL);
    store().setAddress(ADDRESS);

    await store().submitRegistration();

    expect(sync).toHaveBeenCalledTimes(1);
  });

  it('does not sync when the save fails', async () => {
    save.mockRejectedValueOnce(new Error('disk is full'));
    readyToSave();

    await store().submitRegistration();

    expect(sync).not.toHaveBeenCalled();
  });

  it('does not sync on the call it refuses as busy', async () => {
    let finishTheWrite: () => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishTheWrite = resolve;
      }),
    );
    readyToSave();

    const first = store().submitRegistration();
    const second = await store().submitRegistration();

    expect(second).toEqual({ ok: false, reason: 'busy' });
    expect(sync).not.toHaveBeenCalled();

    finishTheWrite();
    await first;
  });

  it('does not wait for the sync before it returns', async () => {
    sync.mockReturnValueOnce(new Promise<void>(() => {}));
    readyToSave();

    const result = await store().submitRegistration();

    expect(result).toEqual({ ok: true, patientUuid: FIRST_UUID });
  });

  it('keeps the draft while a save runs, then clears it when the save succeeds', async () => {
    let finishTheWrite: () => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishTheWrite = resolve;
      }),
    );
    readyToSave();

    const saving = store().submitRegistration();
    store().endIfScreensGone();

    expect(store().patientUuid).toBe(FIRST_UUID);
    expect(store().endAfterSave).toBe(true);
    expect(deletePhoto).not.toHaveBeenCalled();

    finishTheWrite();

    await expect(saving).resolves.toEqual({ ok: true, patientUuid: FIRST_UUID });
    expect(store().patientUuid).toBeNull();
    expect(store().endAfterSave).toBe(false);
    // The saved patient's photo stays.
    expect(deletePhoto).not.toHaveBeenCalled();
  });

  it('discards the draft when a save fails after its screens left', async () => {
    let failTheWrite: (e: Error) => void = () => {};
    save.mockReturnValueOnce(
      new Promise<void>((_, reject) => {
        failTheWrite = reject;
      }),
    );
    readyToSave();

    const saving = store().submitRegistration();
    store().endIfScreensGone();
    failTheWrite(new Error('disk'));

    await expect(saving).resolves.toEqual({ ok: false, reason: 'failed' });
    await waitFor(() => expect(store().patientUuid).toBeNull());
    expect(discardCapture).toHaveBeenCalledWith(FIRST_UUID);
  });
});
