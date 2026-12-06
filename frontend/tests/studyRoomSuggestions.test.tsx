import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getStudyRoom, getStudyRoomSuggestions, getStudyRooms, joinStudyRoom } from '../src/api/studyRooms';
import { getSubjects } from '../src/api/subjects';
import i18n from '../src/i18n';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { StudyRoomData } from '../src/types/studyRooms';

vi.mock('../src/api/studyRooms', () => ({
  getStudyRooms: vi.fn(),
  getStudyRoomSuggestions: vi.fn(),
  getStudyRoom: vi.fn(),
  joinStudyRoom: vi.fn(),
  leaveStudyRoom: vi.fn(),
  getMyTutorSubjects: vi.fn(() => Promise.resolve([])),
  createStudyRoom: vi.fn(),
}));

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([])),
}));

// the student takes Databases this year, so it's in the subjects on the left
vi.mock('../src/api/enrolments', () => ({
  getMySubjects: vi.fn(() => Promise.resolve([{ subjectEditionId: 1, subjectCode: 'DB', subjectName: 'Databases', ects: 6,
    academicYear: 2026, classSection: 'A', status: 'IN_PROGRESS', finalGrade: null }])),
}));

vi.mock('../src/api/academicYears', () => ({
  getAcademicYears: vi.fn(() => Promise.resolve([{ startYear: 2026, semesters: null }])),
}));

const user: CurrentUser = { number: 45123, name: 'Test Student', institutionalEmail: '45123@students.studymatch.com', role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false };
const initialDate = new Date(2026, 9, 5, 9, 0);
const LINK = 'https://meet.google.com/abc-defg-hij';

const room = (changes: Partial<StudyRoomData> = {}): StudyRoomData => ({
  id: 1, subjectId: 1, subjectName: 'Test Quality', tutorNumber: 9001, tutorName: 'Test Tutor',
  startsAt: '2026-10-06T14:00:00', endsAt: '2026-10-06T15:30:00', description: 'Test regression tests',
  capacity: 8, link: null, status: 'SCHEDULED', participantCount: 3, availablePlaces: 5, open: false, ...changes,
});
const other = room({ id: 2, subjectId: 2, subjectName: 'Databases', tutorName: 'Other Tutor', description: 'Joins and indexes', startsAt: '2026-10-07T10:00:00', endsAt: '2026-10-07T11:00:00' });

function renderPage() {
  render(<StudyMatchProvider><StudyRoomsPage currentUser={user} initialDate={initialDate} /></StudyMatchProvider>);
}

const row = () => screen.findByRole('region', { name: 'Fits your week' });

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getStudyRooms).mockResolvedValue([room(), other]);
  vi.mocked(getStudyRoom).mockImplementation(async () => ({ ...room(), tutorAverageRating: null, tutorRatingCount: 0, hosted: false, joined: false, canJoin: true }));
});
afterEach(() => {
  cleanup();
  vi.mocked(getStudyRoomSuggestions).mockReset();
  vi.mocked(joinStudyRoom).mockReset();
  vi.mocked(getSubjects).mockResolvedValue([]);
});

describe('StudyRoom suggestions', () => {
  it('shows the rooms that fit your week above the calendar, with subject, tutor, time and places left', async () => {
    vi.mocked(getStudyRoomSuggestions).mockResolvedValue([room(), other]);
    renderPage();

    const fits = await row();
    const cards = within(fits).getAllByRole('article');
    expect(cards.map(card => within(card).getByRole('heading').textContent)).toEqual(['Test regression tests', 'Joins and indexes']);
    expect(within(cards[0]).getByText('Test Quality')).toBeTruthy();
    expect(within(cards[0]).getByText('Test Tutor')).toBeTruthy();
    expect(within(cards[0]).getByText('3/8 · 5 left')).toBeTruthy();
    expect(within(cards[0]).getByRole('button', { name: 'Join' })).toBeTruthy();
  });

  it('shows a skeleton while the suggestions load', async () => {
    vi.mocked(getStudyRoomSuggestions).mockReturnValue(new Promise(() => undefined));
    renderPage();

    expect(await screen.findByLabelText('Loading suggestions…')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Fits your week' })).toBeNull();
  });

  it('shows no row when nothing fits', async () => {
    vi.mocked(getStudyRoomSuggestions).mockResolvedValue([]);
    renderPage();

    await waitFor(() => expect(screen.queryByLabelText('Loading suggestions…')).toBeNull());
    expect(screen.queryByRole('region', { name: 'Fits your week' })).toBeNull();
  });

  it('shows no row when the suggestions fail, and the calendar still works', async () => {
    vi.mocked(getStudyRoomSuggestions).mockRejectedValue(new Error('down'));
    renderPage();

    expect(await screen.findByRole('button', { name: /^View Test regression tests/ })).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText('Loading suggestions…')).toBeNull());
    expect(screen.queryByRole('region', { name: 'Fits your week' })).toBeNull();
  });

  it('joins from a suggestion, and the card switches to Joined with Leave', async () => {
    vi.mocked(getStudyRoomSuggestions).mockResolvedValue([room()]);
    vi.mocked(joinStudyRoom).mockResolvedValue(room({ link: LINK, participantCount: 4, availablePlaces: 4 }));
    renderPage();
    const fits = await row();

    fireEvent.click(within(fits).getByRole('button', { name: 'Join' }));

    expect(await screen.findByText('You joined Test regression tests. It’s in Joined.')).toBeTruthy();
    expect(joinStudyRoom).toHaveBeenCalledWith(1);
    expect(within(fits).getByText('Joined')).toBeTruthy();
    expect(within(fits).getByRole('button', { name: 'Leave' })).toBeTruthy();
    expect(within(fits).getByText('4/8 · 4 left')).toBeTruthy();
  });

  it('narrows the suggestions to the subject picked on the left', async () => {
    vi.mocked(getSubjects).mockResolvedValue([{ id: 2, code: 'DB', name: 'Databases' }]);
    vi.mocked(getStudyRoomSuggestions).mockResolvedValue([room(), other]);
    renderPage();
    await row();

    fireEvent.click(await screen.findByRole('button', { name: 'Databases' }));

    const cards = within(await row()).getAllByRole('article');
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByRole('heading').textContent).toBe('Joins and indexes');
  });
});
