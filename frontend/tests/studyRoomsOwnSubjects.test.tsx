import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMySubjects } from '../src/api/enrolments';
import { getMyTutorSubjects, getStudyRooms } from '../src/api/studyRooms';
import i18n from '../src/i18n';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { EnrolmentRecordData } from '../src/types/studentDirectory';
import type { StudyRoomData } from '../src/types/studyRooms';

vi.mock('../src/api/studyRooms', () => ({
  getStudyRooms: vi.fn(),
  getStudyRoomSuggestions: vi.fn(() => Promise.resolve([])),
  getStudyRoom: vi.fn(() => Promise.resolve({})),
  getMyTutorSubjects: vi.fn(),
  createStudyRoom: vi.fn(),
}));

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([
    { id: 1, code: 'PROG1', name: 'Test Programming' },
    { id: 2, code: 'STAT', name: 'Test Statistics' },
    { id: 3, code: 'LAW', name: 'Test Tax Law' },
    { id: 4, code: 'DB', name: 'Test Databases' },
  ])),
}));

vi.mock('../src/api/enrolments', () => ({ getMySubjects: vi.fn() }));

const user: CurrentUser = { number: 45123, name: 'Test Student', institutionalEmail: '45123@students.studymatch.com', role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false };
// 20 November: the month's rooms are over by then in some tests
const today = new Date(2026, 10, 20, 9);

const enrolment = (subjectCode: string, status: EnrolmentRecordData['status'] = 'IN_PROGRESS'): EnrolmentRecordData => ({
  subjectEditionId: 1, subjectCode, subjectName: subjectCode, ects: 6, academicYear: 2026, classSection: 'A', status, finalGrade: null,
});

const room = (id: number, subjectId: number, startsAt: string, changes: Partial<StudyRoomData> = {}): StudyRoomData => ({
  id, subjectId, subjectName: `Subject ${subjectId}`, tutorNumber: 9001, tutorName: 'Test Tutor',
  startsAt, endsAt: startsAt.replace('T17', 'T18'), description: `Test room ${id}`, capacity: 8,
  link: null, status: 'SCHEDULED', participantCount: 1, availablePlaces: 7, ...changes,
});

function renderPage() {
  render(<StudyMatchProvider><StudyRoomsPage currentUser={user} initialDate={today} /></StudyMatchProvider>);
}

const filters = () => within(screen.getByRole('group', { name: 'Filters' }));

function phone(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  phone(false);
  vi.mocked(getMySubjects).mockResolvedValue([enrolment('PROG1'), enrolment('STAT'), enrolment('LAW', 'PASSED')]);
  vi.mocked(getMyTutorSubjects).mockResolvedValue([]);
  vi.mocked(getStudyRooms).mockResolvedValue([room(1, 1, '2026-11-25T17:00:00')]);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('StudyRooms opens on your own subjects (#528)', () => {
  it('lists only the subjects you can join rooms of, not the passed ones or the rest of the app', async () => {
    renderPage();

    expect(await filters().findByRole('button', { name: 'Test Programming' })).toBeTruthy();
    expect(filters().getByRole('button', { name: 'Test Statistics' })).toBeTruthy();
    expect(filters().queryByRole('button', { name: 'Test Tax Law' })).toBeNull();
    expect(filters().queryByRole('button', { name: 'Test Databases' })).toBeNull();
  });

  it('lists the subjects you tutor too', async () => {
    vi.mocked(getMyTutorSubjects).mockResolvedValue([{ subjectId: 3, subjectName: 'Test Tax Law' }]);
    renderPage();

    expect(await filters().findByRole('button', { name: 'Test Tax Law' })).toBeTruthy();
  });

  it('hides the rooms of other subjects but keeps one you already joined', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([
      room(1, 1, '2026-11-25T17:00:00'),
      room(2, 4, '2026-11-26T17:00:00'),
      room(3, 4, '2026-11-27T17:00:00', { link: 'https://meet.google.com/abc-defg-hij' }),
    ]);
    renderPage();

    expect(await screen.findByRole('button', { name: /^View Test room 1/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^View Test room 2/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^View Test room 3/ })).toBeTruthy();
  });

  it('shows every subject when your subjects can\'t load', async () => {
    vi.mocked(getMySubjects).mockRejectedValue(new Error('offline'));
    renderPage();

    expect(await filters().findByRole('button', { name: 'Test Databases' })).toBeTruthy();
  });

  it('opens on the month of your next room when this month has none left', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([room(1, 1, '2026-11-02T17:00:00'), room(2, 1, '2026-12-10T17:00:00')]);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'December 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^View Test room 2/ })).toBeTruthy();
  });

  it('says when the next room is in an empty month and goes there', async () => {
    renderPage();
    await screen.findByRole('button', { name: /^View Test room 1/ });

    fireEvent.click(screen.getAllByRole('button', { name: 'Next month' })[0]);

    expect(screen.getByText('The next one is Test room 1, on Wednesday, November 25, 2026.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to November' }));
    expect(screen.getByRole('heading', { name: 'November 2026' })).toBeTruthy();
  });

  it('says nothing is coming up when no room is left', async () => {
    vi.mocked(getStudyRooms).mockResolvedValue([room(1, 1, '2026-11-02T17:00:00')]);
    renderPage();
    await screen.findByRole('button', { name: /^View Test room 1/ });

    fireEvent.click(screen.getAllByRole('button', { name: 'Next month' })[0]);

    expect(screen.getByText('None of your subjects has a study room coming up yet.')).toBeTruthy();
  });

  it('lists the month\'s days with rooms on a phone, instead of the seven-column table', async () => {
    phone(true);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Wednesday, November 25, 2026' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^View Test room 1/ })).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
