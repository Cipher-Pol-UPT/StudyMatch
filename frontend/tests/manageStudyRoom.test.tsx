import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cancelStudyRoom, getMeetLinks, getStudyRooms, updateStudyRoom } from '../src/api/studyRooms';
import i18n from '../src/i18n';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { StudyRoomData } from '../src/types/studyRooms';

vi.mock('../src/api/studyRooms', () => ({
  getMyTutorSubjects: vi.fn(() => Promise.resolve([])),
  createStudyRoom: vi.fn(),
  getMeetLinks: vi.fn(() => Promise.resolve({ automatic: true })),
  getStudyRooms: vi.fn(),
  getStudyRoomSuggestions: vi.fn(() => Promise.resolve([])),
  getStudyRoom: vi.fn(() => Promise.resolve({})),
  joinStudyRoom: vi.fn(),
  leaveStudyRoom: vi.fn(),
  updateStudyRoom: vi.fn(),
  cancelStudyRoom: vi.fn(),
  getStudyRoomParticipants: vi.fn(),
  confirmAttendance: vi.fn(),
}));

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([])),
}));

const tutor = { number: 45123, name: 'Test Tutor' };

// a local time like the backend's, some days from now
const inDays = (days: number, hour: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:00:00`;
};

const room = (changes: Partial<StudyRoomData> = {}): StudyRoomData => ({
  id: 1, subjectId: 7, subjectName: 'Test Quality', tutorNumber: tutor.number, tutorName: tutor.name,
  startsAt: inDays(3, 14), endsAt: inDays(3, 15), description: 'Test regression tests', capacity: 8,
  link: 'https://meet.google.com/abc-defg-hij', status: 'SCHEDULED', participantCount: 5, availablePlaces: 3, open: false, ...changes,
});

async function openHosting() {
  render(<StudyMatchProvider><StudyRoomsPage currentUser={tutor} /></StudyMatchProvider>);
  fireEvent.click(await screen.findByRole('button', { name: /^Hosting/ }));
  return screen.findByRole('article', { name: 'Test regression tests' });
}

async function openEdit() {
  await openHosting();
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  return screen.getByRole('dialog', { name: 'Edit StudyRoom' });
}

const save = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getStudyRooms).mockResolvedValue([room()]);
});
afterEach(() => {
  cleanup();
  vi.mocked(updateStudyRoom).mockReset();
  vi.mocked(cancelStudyRoom).mockReset();
});

describe('manage my StudyRoom', () => {
  it('offers Edit and Cancel StudyRoom on a room you host that has not started', async () => {
    await openHosting();

    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel StudyRoom' })).toBeTruthy();
  });

  it('offers neither once the room has started', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([room({ startsAt: inDays(-1, 14), endsAt: inDays(5, 15) })]);
    await openHosting();

    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel StudyRoom' })).toBeNull();
  });

  it('edits the room with its values filled in and the subject locked, then shows the new places', async () => {
    vi.mocked(updateStudyRoom).mockResolvedValue(room({ capacity: 10, availablePlaces: 5 }));
    const dialog = await openEdit();

    expect((within(dialog).getByLabelText('Subject') as HTMLSelectElement).disabled).toBe(true);
    expect((within(dialog).getByLabelText('Start') as HTMLInputElement).value).toBe('14:00');
    expect((within(dialog).getByLabelText(/Description/) as HTMLTextAreaElement).value).toBe('Test regression tests');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Increase' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Increase' }));
    save(dialog);

    expect(await screen.findByText('StudyRoom updated.')).toBeTruthy();
    expect(updateStudyRoom).toHaveBeenCalledWith(1, {
      startsAt: room().startsAt.slice(0, 16), endsAt: room().endsAt.slice(0, 16), capacity: 10,
      link: 'https://meet.google.com/abc-defg-hij', description: 'Test regression tests', open: false,
    });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit StudyRoom' })).toBeNull());
    expect(screen.getByText(/5\/10/)).toBeTruthy();
  });

  it('preselects open access and lets the tutor close the room to other students', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([room({ open: true })]);
    vi.mocked(updateStudyRoom).mockResolvedValue(room());
    const dialog = await openEdit();
    const toggle = within(dialog).getByRole('switch', { name: 'Let students outside this subject join' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);
    save(dialog);

    expect(await screen.findByText('StudyRoom updated.')).toBeTruthy();
    expect(updateStudyRoom).toHaveBeenCalledWith(1, expect.objectContaining({ open: false }));
    expect(screen.queryByText('Open to students outside this subject')).toBeNull();
  });

  it('shows a capacity below the participants under Places', async () => {
    vi.mocked(updateStudyRoom).mockRejectedValue({ code: 'CAPACITY_BELOW_PARTICIPANTS', params: { participants: 5 } });
    const dialog = await openEdit();

    save(dialog);

    expect(await within(dialog).findByText('Capacity cannot be below 5 participants.')).toBeTruthy();
    expect(within(dialog).getByRole('spinbutton').getAttribute('aria-invalid')).toBe('true');
  });

  it('shows a start in the past under the date and an end before the start under the end time', async () => {
    vi.mocked(updateStudyRoom).mockRejectedValueOnce({ code: 'STUDYROOM_IN_PAST' });
    const dialog = await openEdit();
    save(dialog);
    expect(await within(dialog).findByText('The StudyRoom cannot start in the past.')).toBeTruthy();
    expect(within(dialog).getByLabelText('Date').getAttribute('aria-invalid')).toBe('true');

    vi.mocked(updateStudyRoom).mockRejectedValueOnce({ code: 'STUDYROOM_ENDS_BEFORE_START' });
    save(dialog);
    expect(await within(dialog).findByText('The StudyRoom must end after it starts.')).toBeTruthy();
    expect(within(dialog).getByLabelText('End').getAttribute('aria-invalid')).toBe('true');
  });

  it('shows an overlap in the banner at the top, naming the other room', async () => {
    vi.mocked(updateStudyRoom).mockRejectedValue({
      code: 'STUDYROOM_OVERLAP', params: { subject: 'Test Maths', startsAt: '14:00', endsAt: '15:00' },
    });
    const dialog = await openEdit();

    save(dialog);

    expect((await within(dialog).findByRole('alert')).textContent).toContain('This overlaps your Test Maths StudyRoom');
  });

  it('closes the form with a toast and takes the actions away when the room already started', async () => {
    vi.mocked(updateStudyRoom).mockRejectedValue({ code: 'STUDYROOM_ALREADY_STARTED' });
    const dialog = await openEdit();

    save(dialog);

    expect(await screen.findByText('This StudyRoom has already started.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit StudyRoom' })).toBeNull());
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('cancels with the reason, and the room leaves the list', async () => {
    vi.mocked(cancelStudyRoom).mockResolvedValue(room({ status: 'CANCELLED' }));
    await openHosting();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel StudyRoom' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancel this StudyRoom?' });
    expect(dialog.textContent).toContain('The 5 participants are told');

    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: ' I am ill ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel StudyRoom' }));

    expect(await screen.findByText('StudyRoom cancelled.')).toBeTruthy();
    expect(cancelStudyRoom).toHaveBeenCalledWith(1, 'I am ill');
    expect(screen.queryByRole('article', { name: 'Test regression tests' })).toBeNull();
  });

  it('cancels without a reason, sending none', async () => {
    vi.mocked(cancelStudyRoom).mockResolvedValue(room({ status: 'CANCELLED' }));
    await openHosting();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel StudyRoom' }));

    fireEvent.click(within(screen.getByRole('dialog', { name: 'Cancel this StudyRoom?' })).getByRole('button', { name: 'Cancel StudyRoom' }));

    await waitFor(() => expect(cancelStudyRoom).toHaveBeenCalledWith(1, null));
  });

  it('keeps the room with Keep it', async () => {
    await openHosting();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel StudyRoom' }));

    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));

    expect(cancelStudyRoom).not.toHaveBeenCalled();
    expect(screen.getByRole('article', { name: 'Test regression tests' })).toBeTruthy();
  });

  it('moves an edited room to its new place in the list', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([room(), room({ id: 2, description: 'Test later room', startsAt: inDays(5, 14), endsAt: inDays(5, 15) })]);
    vi.mocked(updateStudyRoom).mockResolvedValue(room({ startsAt: inDays(7, 14), endsAt: inDays(7, 15) }));
    const card = await openHosting();
    // Edit and Cancel are inside the room's card (#672)
    expect(within(card).getByRole('button', { name: 'Cancel StudyRoom' })).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Edit' }));

    save(screen.getByRole('dialog', { name: 'Edit StudyRoom' }));

    expect(await screen.findByText('StudyRoom updated.')).toBeTruthy();
    expect(screen.getAllByRole('article').map((article) => article.querySelector('h3')?.textContent))
      .toEqual(['Test later room', 'Test regression tests']);
  });

  it("can't close the form while it saves, and the answer still closes it", async () => {
    let answer: (saved: StudyRoomData) => void = () => {};
    vi.mocked(updateStudyRoom).mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const dialog = await openEdit();
    save(dialog);

    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    // past the closing animation, so a dialog on its way out doesn't count
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));

    expect(screen.getByRole('dialog', { name: 'Edit StudyRoom' })).toBeTruthy();
    answer(room({ capacity: 9 }));
    expect(await screen.findByText('StudyRoom updated.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit StudyRoom' })).toBeNull());
  });

  it('says in edit that an empty Meet link makes a new one', async () => {
    const dialog = await openEdit();

    expect(await within(dialog).findByText('Leave it empty and a new Meet link is made for you.')).toBeTruthy();
  });

  it('says in edit to keep a pasted link when Google is not set up (#681)', async () => {
    vi.mocked(getMeetLinks).mockResolvedValueOnce({ automatic: false });
    const dialog = await openEdit();

    expect(await within(dialog).findByText("Automatic Meet links aren't set up in StudyMatch yet, so paste a Google Meet link you already have.")).toBeTruthy();
    expect(within(dialog).queryByText('Leave it empty and a new Meet link is made for you.')).toBeNull();
  });

  it('stops an emptied link in edit when Google is not set up, without sending it (#681)', async () => {
    vi.mocked(getMeetLinks).mockResolvedValueOnce({ automatic: false });
    const dialog = await openEdit();
    await within(dialog).findByText(/aren't set up in StudyMatch yet/);

    fireEvent.change(within(dialog).getByLabelText('Google Meet link'), { target: { value: '  ' } });
    save(dialog);

    expect(await within(dialog).findByText('Check the highlighted fields.')).toBeTruthy();
    expect(within(dialog).getByText('This field is required.')).toBeTruthy();
    expect(updateStudyRoom).not.toHaveBeenCalled();
  });
});
