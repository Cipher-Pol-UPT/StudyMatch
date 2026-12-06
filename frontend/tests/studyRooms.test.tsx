import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StudyRoomsPage } from '../src/pages/studyRooms/StudyRoomsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { StudyRoomData, StudyRoomDetailData } from '../src/types/studyRooms';

const mocks = vi.hoisted(() => {
  const studentNumber = 45123;
  const rooms: StudyRoomData[] = [
    { id: 1, subjectId: 1, subjectName: 'Programming Lab', tutorNumber: 9001, tutorName: 'Tiago Costa',
      startsAt: '2026-10-05T17:30:00', endsAt: '2026-10-05T18:30:00', description: 'Clean code, clear thinking',
      capacity: 12, link: null, status: 'SCHEDULED', participantCount: 5, availablePlaces: 7, open: false },
    { id: 2, subjectId: 2, subjectName: 'Statistics', tutorNumber: 9002, tutorName: 'Leonor Faria',
      startsAt: '2026-10-06T17:30:00', endsAt: '2026-10-06T18:30:00', description: 'Making sense of probability',
      capacity: 12, link: 'https://meet.google.com/abc-defg-hij', status: 'SCHEDULED', participantCount: 6, availablePlaces: 6, open: false },
    { id: 3, subjectId: 1, subjectName: 'Programming Lab', tutorNumber: studentNumber, tutorName: 'Manu Yepes',
      startsAt: '2026-10-07T17:30:00', endsAt: '2026-10-07T18:30:00', description: 'Java collections in practice',
      capacity: 12, link: 'https://meet.google.com/xyz-wxyz-xyz', status: 'SCHEDULED', participantCount: 0, availablePlaces: 12, open: false },
  ];
  // Physics was passed, and Calculus is from last year but still in progress, so neither is taken this year
  const subjects = [{ id: 1, code: 'PL', name: 'Programming Lab' }, { id: 2, code: 'ST', name: 'Statistics' },
    { id: 3, code: 'CA', name: 'Calculus' }, { id: 4, code: 'PH', name: 'Physics' }];
  const enrolment = (subjectCode: string, status: 'IN_PROGRESS' | 'PASSED', academicYear = 2026) => ({ subjectEditionId: 1, subjectCode,
    subjectName: subjectCode, ects: 6, academicYear, classSection: 'A', status, finalGrade: null });
  const mySubjects = [enrolment('PL', 'IN_PROGRESS'), enrolment('ST', 'IN_PROGRESS'), enrolment('PH', 'PASSED'),
    enrolment('CA', 'IN_PROGRESS', 2025)];
  // a Calculus room someone else hosts, which isn't the student's
  const calculusRoom = (id: number, startsAt: string): StudyRoomData => ({ id, subjectId: 3, subjectName: 'Calculus', tutorNumber: 9003,
    tutorName: 'Rui Mota', startsAt, endsAt: startsAt.replace('T17', 'T18'), description: 'Limits', capacity: 12, link: null,
    status: 'SCHEDULED', participantCount: 1, availablePlaces: 11, open: false });
  const detailOf = (id: number): StudyRoomDetailData => {
    const room = rooms.find((item) => item.id === id)!;
    return { ...room, tutorAverageRating: 4.9, tutorRatingCount: 18,
      hosted: room.tutorNumber === studentNumber,
      joined: room.tutorNumber !== studentNumber && room.link != null,
      canJoin: room.tutorNumber !== studentNumber && room.link == null };
  };
  const joinStudyRoom = vi.fn((id: number) => Promise.resolve({ ...rooms.find((item) => item.id === id)!,
    link: 'https://meet.google.com/abc-defg-hij', participantCount: 6, availablePlaces: 6 }));
  const leaveStudyRoom = vi.fn((id: number) => Promise.resolve({ ...rooms.find((item) => item.id === id)!,
    link: null, participantCount: 5, availablePlaces: 7 }));
  return { rooms, subjects, mySubjects, enrolment, calculusRoom, detailOf, joinStudyRoom, leaveStudyRoom };
});

vi.mock('../src/api/studyRooms', () => ({
  getStudyRooms: vi.fn(() => Promise.resolve(mocks.rooms)),
  getStudyRoomSuggestions: vi.fn(() => Promise.resolve([])),
  getStudyRoom: vi.fn((id: number) => Promise.resolve(mocks.detailOf(id))),
  joinStudyRoom: mocks.joinStudyRoom,
  leaveStudyRoom: mocks.leaveStudyRoom,
  getMyTutorSubjects: vi.fn(() => Promise.resolve([])),
  createStudyRoom: vi.fn(),
}));

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve(mocks.subjects)),
}));

vi.mock('../src/api/enrolments', () => ({
  getMySubjects: vi.fn(() => Promise.resolve(mocks.mySubjects)),
}));

// 2026/2027 is the current year, the newest one registered
vi.mock('../src/api/academicYears', () => ({
  getAcademicYears: vi.fn(() => Promise.resolve([{ startYear: 2026, semesters: null }, { startYear: 2025, semesters: null }])),
}));

import { getAcademicYears } from '../src/api/academicYears';
import { getMySubjects } from '../src/api/enrolments';
import { getMyTutorSubjects, getStudyRooms, joinStudyRoom, leaveStudyRoom } from '../src/api/studyRooms';

const user: CurrentUser = { number: 45123, name: 'Manu Yepes', institutionalEmail: '45123@students.studymatch.com', role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false };
const initialDate = new Date(2026, 9, 5);

function renderPage(date = initialDate) {
  render(<StudyMatchProvider><StudyRoomsPage currentUser={user} initialDate={date} /></StudyMatchProvider>);
}

afterEach(cleanup);
beforeEach(async () => { await i18n.changeLanguage('en'); });

describe('study rooms', () => {
  it('loads the rooms and the subjects from the backend', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: /^View Clean code/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Programming Lab' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Statistics' })).toBeTruthy();
    expect(screen.queryByText('Demo')).toBeNull();
  });

  it('lists only the subjects the student takes this year', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: 'Statistics' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Calculus' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Physics' })).toBeNull();
  });

  it('opens on the month of the next room when this month has none left', async () => {
    renderPage(new Date(2026, 8, 28));
    expect(await screen.findByRole('button', { name: /^View Clean code/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'October 2026' })).toBeTruthy();
  });

  it('still opens on the next room\'s month when this month only has a room of a subject the student doesn\'t take', async () => {
    vi.mocked(getStudyRooms).mockResolvedValueOnce([mocks.calculusRoom(4, '2026-09-30T17:30:00'), ...mocks.rooms]);
    renderPage(new Date(2026, 8, 28));
    expect(await screen.findByRole('button', { name: /^View Clean code/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'October 2026' })).toBeTruthy();
  });

  it('a student with nothing this year doesn\'t get an old subject still in progress', async () => {
    vi.mocked(getMySubjects).mockResolvedValueOnce([mocks.enrolment('CA', 'IN_PROGRESS', 2025), mocks.enrolment('PH', 'PASSED', 2025)]);
    renderPage();
    await screen.findByRole('button', { name: /^View Clean code/ });
    await waitFor(() => expect(getAcademicYears).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByRole('button', { name: 'Calculus' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Programming Lab' })).toBeNull();
  });

  it('waits for the tutored subjects before picking the month, when the next room is in one', async () => {
    // the student tutors Calculus, and that list comes in after everything else
    let tutored: (subjects: { subjectId: number; subjectName: string }[]) => void = () => {};
    vi.mocked(getMyTutorSubjects).mockImplementationOnce(() => new Promise((resolve) => { tutored = resolve; }));
    vi.mocked(getStudyRooms).mockResolvedValueOnce([mocks.calculusRoom(4, '2026-09-30T17:30:00'), ...mocks.rooms]);
    renderPage(new Date(2026, 8, 28));
    await waitFor(() => expect(getAcademicYears).toHaveBeenCalled());
    await act(async () => {});
    await act(async () => tutored([{ subjectId: 3, subjectName: 'Calculus' }]));
    expect(await screen.findByRole('button', { name: /^View Limits/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'September 2026' })).toBeTruthy();
  });

  it('an empty month\'s shortcut skips the rooms of subjects the student doesn\'t take', async () => {
    const january = { ...mocks.rooms[0], id: 5, startsAt: '2027-01-11T17:30:00', endsAt: '2027-01-11T18:30:00' };
    vi.mocked(getStudyRooms).mockResolvedValueOnce([...mocks.rooms, mocks.calculusRoom(4, '2026-12-02T17:30:00'), january]);
    renderPage();
    await screen.findByRole('button', { name: /^View Clean code/ });
    fireEvent.click(screen.getAllByRole('button', { name: 'Next month' })[0]);
    expect(screen.getByText(/^The next one is on Monday, (11 )?January (11, )?2027\.$/)).toBeTruthy();
  });

  it('an empty month says when the next room is and goes there', async () => {
    renderPage();
    await screen.findByRole('button', { name: /^View Clean code/ });
    fireEvent.click(screen.getAllByRole('button', { name: 'Previous month' })[0]);
    expect(screen.getByText(/^The next one is on Monday, (5 )?October (5, )?2026\.$/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to it' }));
    expect(screen.getByRole('button', { name: /^View Clean code/ })).toBeTruthy();
  });

  it('shows only the clicked subject, then restores all subjects', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Statistics' }));
    expect(screen.getByRole('button', { name: /^View Making sense/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^View Clean code/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show all subjects' }));
    expect(await screen.findByRole('button', { name: /^View Clean code/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^View Java collections/ })).toBeTruthy();
  });

  it('opens a room and shows its tutor and rating from the detail endpoint', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^View Clean code/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Selected study room' });
    expect(within(dialog).getByRole('heading', { name: 'Clean code, clear thinking' })).toBeTruthy();
    expect(within(dialog).getByText('Tiago Costa')).toBeTruthy();
    expect(within(dialog).getByText('4.9')).toBeTruthy();
    expect(within(dialog).getByText('5/12 · 7 left')).toBeTruthy();
  });

  it('joining calls the backend and leaves the room updated', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^View Clean code/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Selected study room' });
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Join' }));
    await waitFor(() => expect(joinStudyRoom).toHaveBeenCalledWith(1));
    expect(await within(dialog).findByText('6/12 · 6 left')).toBeTruthy();
  });

  it('shows joined rooms in inscriptions and hosted rooms in my study rooms', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Joined/ }));
    expect(await screen.findByRole('article', { name: 'Making sense of probability' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'Clean code, clear thinking' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Hosting/ }));
    expect(await screen.findByRole('article', { name: 'Java collections in practice' })).toBeTruthy();
    expect(screen.queryByRole('article', { name: 'Making sense of probability' })).toBeNull();
  });

  it('leaving a joined room calls the backend', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Joined/ }));
    const room = await screen.findByRole('article', { name: 'Making sense of probability' });
    fireEvent.click(within(room).getByRole('button', { name: 'Leave' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Leave this StudyRoom?' })).getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(leaveStudyRoom).toHaveBeenCalledWith(2));
  });
});
