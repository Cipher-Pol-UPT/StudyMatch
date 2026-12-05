import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStudyRoom, getStudyRooms, joinStudyRoom, leaveStudyRoom } from '../src/api/studyRooms';
import i18n from '../src/i18n';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { StudyRoomData, StudyRoomDetailData } from '../src/types/studyRooms';

vi.mock('../src/api/studyRooms', () => ({
  getStudyRooms: vi.fn(),
  getStudyRoomSuggestions: vi.fn(() => Promise.resolve([])),
  getStudyRoom: vi.fn(),
  joinStudyRoom: vi.fn(),
  leaveStudyRoom: vi.fn(),
  getMyTutorSubjects: vi.fn(() => Promise.resolve([])),
  createStudyRoom: vi.fn(),
}));

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([])),
}));

const user: CurrentUser = { number: 45123, name: 'Test Student', institutionalEmail: '45123@students.studymatch.com', role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false };
// the page's clock: the morning of the 5th, before the rooms start
const initialDate = new Date(2026, 9, 5, 9, 0);
const LINK = 'https://meet.google.com/abc-defg-hij';

const open = (changes: Partial<StudyRoomData> = {}): StudyRoomData => ({
  id: 1, subjectId: 1, subjectName: 'Test Quality', tutorNumber: 9001, tutorName: 'Test Tutor',
  startsAt: '2026-10-05T14:00:00', endsAt: '2026-10-05T15:30:00', description: 'Test regression tests',
  capacity: 8, link: null, status: 'SCHEDULED', participantCount: 3, availablePlaces: 5, open: false, ...changes,
});
const detail = (room: StudyRoomData): StudyRoomDetailData => ({
  ...room, tutorAverageRating: 4.6, tutorRatingCount: 12, hosted: false, joined: room.link != null, canJoin: room.link == null,
});

function renderPage() {
  render(<StudyMatchProvider><StudyRoomsPage currentUser={user} initialDate={initialDate} /></StudyMatchProvider>);
}

async function openRoom() {
  fireEvent.click(await screen.findByRole('button', { name: /^View Test regression tests/ }));
  return screen.findByRole('dialog', { name: 'Selected study room' });
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getStudyRooms).mockResolvedValue([open()]);
  vi.mocked(getStudyRoom).mockImplementation(async () => detail(open()));
});
afterEach(() => {
  cleanup();
  vi.mocked(joinStudyRoom).mockReset();
  vi.mocked(leaveStudyRoom).mockReset();
});

describe('join and leave a StudyRoom', () => {
  it('waits for closed-room eligibility and explains why an ineligible student cannot join', async () => {
    let resolveDetail!: (room: StudyRoomDetailData) => void;
    vi.mocked(getStudyRoom).mockReturnValue(new Promise(resolve => { resolveDetail = resolve; }));
    renderPage();
    const dialog = within(await openRoom());

    expect(dialog.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(dialog.queryByText('Only students taking this subject this year can join.')).toBeNull();
    resolveDetail({ ...detail(open()), canJoin: false });

    expect(await dialog.findByText('Only students taking this subject this year can join.')).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'Join' })).toBeNull();
    expect(joinStudyRoom).not.toHaveBeenCalled();
  });

  it('marks an open room on the calendar and in the details and offers Join when eligible', async () => {
    const room = open({ open: true });
    vi.mocked(getStudyRooms).mockResolvedValue([room]);
    vi.mocked(getStudyRoom).mockResolvedValue(detail(room));
    renderPage();

    const event = await screen.findByRole('button', { name: /View Test regression tests.*Open to students outside this subject/ });
    expect(within(event).getByText('Open')).toBeTruthy();
    fireEvent.click(event);
    const dialog = within(await screen.findByRole('dialog', { name: 'Selected study room' }));
    expect(dialog.getByText('Open to students outside this subject')).toBeTruthy();
    expect(await dialog.findByRole('button', { name: 'Join' })).toBeTruthy();
  });

  it('joins, says so in a toast, and the card switches to Joined with Leave', async () => {
    vi.mocked(joinStudyRoom).mockResolvedValue(open({ link: LINK, participantCount: 4, availablePlaces: 4 }));
    renderPage();
    const dialog = await openRoom();

    fireEvent.click(await within(dialog).findByRole('button', { name: 'Join' }));

    expect(await screen.findByText('You joined Test regression tests. It’s in Joined.')).toBeTruthy();
    expect(within(dialog).getByText('Joined')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Leave' })).toBeTruthy();
    expect(within(dialog).getByText('4/8 · 4 left')).toBeTruthy();
  });

  it('names the Portuguese registrations tab in the join notice', async () => {
    await i18n.changeLanguage('pt');
    vi.mocked(joinStudyRoom).mockResolvedValue(open({ link: LINK }));
    renderPage();
    const topic = 'Test regression tests';
    const roomButton = await screen.findByRole('button', { name: name => name.includes(topic) });
    fireEvent.click(roomButton);
    const dialog = within(await screen.findByRole('dialog', { name: i18n.t('studyRooms.selectedRoom') }));
    fireEvent.click(await dialog.findByRole('button', { name: i18n.t('rooms.join') }));

    expect(await screen.findByText(`Inscreveu-se em ${topic}. A sessão está no separador «As minhas inscrições».`)).toBeTruthy();
    expect(screen.getByRole('button', { name: /^As minhas inscrições/ })).toBeTruthy();
  });

  it('asks before leaving, and Stay keeps the place', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([open({ link: LINK })]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Joined/ }));
    const card = await screen.findByRole('article', { name: 'Test regression tests' });

    fireEvent.click(within(card).getByRole('button', { name: 'Leave' }));
    const confirm = screen.getByRole('dialog', { name: 'Leave this StudyRoom?' });
    expect(confirm.textContent).toContain('Your place goes back to the other students.');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Stay' }));

    expect(leaveStudyRoom).not.toHaveBeenCalled();
    expect(screen.getByRole('article', { name: 'Test regression tests' })).toBeTruthy();
  });

  it('leaves once confirmed, and the room drops out of Joined', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([open({ link: LINK })]);
    vi.mocked(leaveStudyRoom).mockResolvedValue(open({ participantCount: 2, availablePlaces: 6 }));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Joined/ }));
    fireEvent.click(within(await screen.findByRole('article', { name: 'Test regression tests' })).getByRole('button', { name: 'Leave' }));

    fireEvent.click(within(screen.getByRole('dialog', { name: 'Leave this StudyRoom?' })).getByRole('button', { name: 'Leave' }));

    expect(await screen.findByText('You left Test regression tests.')).toBeTruthy();
    expect(leaveStudyRoom).toHaveBeenCalledWith(1);
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Test regression tests' })).toBeNull());
  });

  it('shows a full room as Full with a toast when it filled up meanwhile', async () => {
    vi.mocked(joinStudyRoom).mockRejectedValue({ code: 'STUDYROOM_FULL' });
    renderPage();
    const dialog = await openRoom();
    const join = await within(dialog).findByRole('button', { name: 'Join' });
    vi.mocked(getStudyRoom).mockImplementation(async () => detail(open({ status: 'FULL', participantCount: 8, availablePlaces: 0 })));

    fireEvent.click(join);

    expect(await screen.findByText('This StudyRoom is full.')).toBeTruthy();
    const full = await within(dialog).findByRole('button', { name: 'Full' });
    expect((full as HTMLButtonElement).disabled).toBe(true);
  });

  it('names the room it overlaps in a banner above the card', async () => {
    vi.mocked(joinStudyRoom).mockRejectedValue({
      code: 'JOINED_STUDYROOM_OVERLAP', params: { id: 7, subject: 'Test Statistics', startsAt: '2026-10-05T14:30:00', endsAt: '2026-10-05T15:30:00' },
    });
    renderPage();
    const dialog = await openRoom();

    fireEvent.click(await within(dialog).findByRole('button', { name: 'Join' }));

    const banner = await within(dialog).findByRole('alert');
    expect(banner.textContent).toContain('Test Statistics');
    expect(banner.textContent).toContain('14:30 – 15:30');
    expect(banner.textContent).not.toContain('2026-10-05T');
  });

  it('switches to Leave when you had already joined', async () => {
    vi.mocked(joinStudyRoom).mockRejectedValue({ code: 'ALREADY_JOINED_STUDYROOM' });
    renderPage();
    const dialog = await openRoom();
    const join = await within(dialog).findByRole('button', { name: 'Join' });
    vi.mocked(getStudyRoom).mockImplementation(async () => detail(open({ link: LINK })));

    fireEvent.click(join);

    expect(await within(dialog).findByRole('button', { name: 'Leave' })).toBeTruthy();
  });

  it('offers neither Join nor Leave once the room has started', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([open({ startsAt: '2026-10-05T08:00:00', endsAt: '2026-10-05T10:00:00' })]);
    vi.mocked(getStudyRoom).mockImplementation(async () => detail(open({ startsAt: '2026-10-05T08:00:00', endsAt: '2026-10-05T10:00:00' })));
    renderPage();
    const dialog = await openRoom();

    await within(dialog).findByText('Test Tutor');
    expect(within(dialog).queryByRole('button', { name: 'Join' })).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'Leave' })).toBeNull();
  });

  it('drops the overlap banner when the card closes, so it is gone the next time', async () => {
    vi.mocked(joinStudyRoom).mockRejectedValue({
      code: 'JOINED_STUDYROOM_OVERLAP', params: { id: 7, subject: 'Test Statistics', startsAt: '2026-10-05T14:30:00', endsAt: '2026-10-05T15:30:00' },
    });
    renderPage();
    let dialog = await openRoom();
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Join' }));
    expect(await within(dialog).findByRole('alert')).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Selected study room' })).toBeNull());
    dialog = await openRoom();

    await within(dialog).findByText('Test Tutor');
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('drops the overlap banner after leaving a room', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([open(), open({ id: 7, description: 'Test clashing room', link: LINK })]);
    vi.mocked(joinStudyRoom).mockRejectedValue({
      code: 'JOINED_STUDYROOM_OVERLAP', params: { id: 7, subject: 'Test Statistics', startsAt: '2026-10-05T14:30:00', endsAt: '2026-10-05T15:30:00' },
    });
    vi.mocked(leaveStudyRoom).mockResolvedValue(open({ id: 7, description: 'Test clashing room' }));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Joined/ }));
    fireEvent.click(await screen.findByRole('button', { name: /^Calendar/ }));
    const dialog = await openRoom();
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Join' }));
    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Selected study room' })).toBeNull());

    fireEvent.click(await screen.findByRole('button', { name: /^Joined/ }));
    fireEvent.click(within(await screen.findByRole('article', { name: 'Test clashing room' })).getByRole('button', { name: 'Leave' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Leave this StudyRoom?' })).getByRole('button', { name: 'Leave' }));

    expect(await screen.findByText('You left Test clashing room.')).toBeTruthy();
    expect(screen.queryByText(/This overlaps/)).toBeNull();
  });

  it('sends one join when Join is pressed twice', async () => {
    let answer: (room: StudyRoomData) => void = () => {};
    vi.mocked(joinStudyRoom).mockReturnValue(new Promise(resolve => { answer = resolve; }));
    renderPage();
    const dialog = await openRoom();

    fireEvent.click(await within(dialog).findByRole('button', { name: 'Join' }));
    fireEvent.click(within(dialog).getByRole('button', { name: /Join/ }));
    answer(open({ link: LINK, participantCount: 4, availablePlaces: 4 }));

    expect(await within(dialog).findByRole('button', { name: 'Leave' })).toBeTruthy();
    expect(joinStudyRoom).toHaveBeenCalledTimes(1);
  });
});
