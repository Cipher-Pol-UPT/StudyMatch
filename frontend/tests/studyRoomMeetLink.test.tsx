import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStudyRoom, getStudyRooms } from '../src/api/studyRooms';
import i18n from '../src/i18n';
import { StudyRoomPreview } from '../src/pages/studyRooms/StudyRoomPreview';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { StudyRoomData } from '../src/types/studyRooms';

vi.mock('../src/api/studyRooms', () => ({
  getStudyRooms: vi.fn(),
  getStudyRoomSuggestions: vi.fn(() => Promise.resolve([])),
  getStudyRoom: vi.fn(),
  getMyTutorSubjects: vi.fn(() => Promise.resolve([])),
}));
vi.mock('../src/api/subjects', () => ({ getSubjects: vi.fn(() => Promise.resolve([])) }));
vi.mock('../src/api/tutorRatings', () => ({ getPendingTutorRatings: vi.fn(() => Promise.resolve([])), rateTutor: vi.fn() }));

const LINK = 'https://meet.google.com/abc-defg-hij';
const TUTOR = 50001;
const STUDENT = 50002;
// the backend sends the link only to the tutor and to students who joined
const room = (link: string | null): StudyRoomData => ({
  id: 4, subjectId: 3, subjectName: 'Programming I', tutorNumber: TUTOR, tutorName: 'Ana Silva',
  startsAt: '2099-05-10T14:00:00', endsAt: '2099-05-10T15:30:00', description: 'Loops', capacity: 6, link,
  status: 'SCHEDULED', participantCount: 2, availablePlaces: 4, open: false,
});

function preview(data: StudyRoomData, student: number, timing: { started?: boolean; ended?: boolean } = {}) {
  render(<StudyMatchProvider><StudyRoomPreview room={data} studentNumber={student} onToggleMembership={vi.fn()} {...timing} /></StudyMatchProvider>);
}

// the start in the page's language, as the card writes it
const START = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' }).format(new Date('2099-05-10T14:00:00'));
const meetLink = () => screen.queryByRole('link', { name: i18n.t('rooms.joinMeet') });
const opensAt = () => screen.queryByRole('button', { name: i18n.t('rooms.meetOpens', { time: START }) });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(cleanup);

describe('the Meet link in a StudyRoom', () => {
  it('opens the call in a new tab for a joined student once it started', () => {
    preview(room(LINK), STUDENT, { started: true });

    const link = meetLink();
    expect(link?.getAttribute('href')).toBe(LINK);
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  it('says when it opens before the start, for the host and for a joined student, next to Leave', () => {
    preview(room(LINK), TUTOR);
    expect((opensAt() as HTMLButtonElement).disabled).toBe(true);
    expect(meetLink()).toBeNull();
    cleanup();

    preview(room(LINK), STUDENT);
    expect((opensAt() as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole('button', { name: i18n.t('rooms.leave') })).toBeTruthy();
  });

  it('shows nothing to a student who did not join', () => {
    preview(room(null), STUDENT, { started: true });

    expect(meetLink()).toBeNull();
    expect(opensAt()).toBeNull();
  });

  it('goes once the room ended', () => {
    preview(room(LINK), TUTOR, { started: true, ended: true });

    expect(meetLink()).toBeNull();
  });
});

describe('the Meet link on the StudyRooms page', () => {
  const user: CurrentUser = { number: STUDENT, name: 'Test Student', institutionalEmail: '50002@students.studymatch.com', role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false };
  // half a minute before a joined room starts, so the page's minute tick comes after the start
  const initialDate = new Date(2026, 9, 5, 13, 59, 30);
  const joined: StudyRoomData = { ...room(LINK), startsAt: '2026-10-05T14:00:00', endsAt: '2026-10-05T15:30:00' };

  beforeEach(() => {
    vi.useFakeTimers({ now: initialDate, shouldAdvanceTime: true });
    vi.mocked(getStudyRooms).mockResolvedValue([joined]);
    vi.mocked(getStudyRoom).mockResolvedValue({ ...joined, tutorAverageRating: 4.6, tutorRatingCount: 12, hosted: false, joined: true, canJoin: false });
  });
  afterEach(() => vi.useRealTimers());

  it('opens right at the start and goes right at the end, in a card left open', async () => {
    render(<StudyMatchProvider><StudyRoomsPage currentUser={user} initialDate={initialDate} /></StudyMatchProvider>);
    fireEvent.click(await screen.findByRole('button', { name: /^View Loops/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Selected study room' }));
    const opens = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' }).format(new Date(joined.startsAt));
    expect(dialog.getByRole('button', { name: i18n.t('rooms.meetOpens', { time: opens }) })).toBeTruthy();

    await act(async () => { vi.advanceTimersByTime(30_000); });
    expect(dialog.getByRole('link', { name: i18n.t('rooms.joinMeet') }).getAttribute('href')).toBe(LINK);

    await act(async () => { vi.advanceTimersByTime(90 * 60_000); });
    expect(dialog.queryByRole('link', { name: i18n.t('rooms.joinMeet') })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Selected study room' })).toBeTruthy();
  });

  it('still opens right at the start when the rooms load after the page opened', async () => {
    vi.mocked(getStudyRooms).mockReturnValue(new Promise(resolve => { setTimeout(() => resolve([joined]), 10_000); }));
    render(<StudyMatchProvider><StudyRoomsPage currentUser={user} initialDate={initialDate} /></StudyMatchProvider>);
    await act(async () => { vi.advanceTimersByTime(10_000); });
    fireEvent.click(await screen.findByRole('button', { name: /^View Loops/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Selected study room' }));
    expect(dialog.queryByRole('link', { name: i18n.t('rooms.joinMeet') })).toBeNull();

    await act(async () => { vi.advanceTimersByTime(20_000); });
    expect(dialog.getByRole('link', { name: i18n.t('rooms.joinMeet') })).toBeTruthy();
  });
});
