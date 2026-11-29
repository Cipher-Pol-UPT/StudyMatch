import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentEditions } from '../src/api/enrolments';
import { getRooms } from '../src/api/rooms';
import { getClassSectionTimetable, getRoomTimetable, getTeachers, getTeacherTimetable } from '../src/api/timetables';
import i18n from '../src/i18n';
import { StaffTimetablesPage } from '../src/pages/staff/StaffTimetablesPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { RoomData } from '../src/types/rooms';
import type { SubjectEditionData } from '../src/types/studentDirectory';
import type { TimetableData } from '../src/types/timetables';

vi.mock('../src/api/enrolments', () => ({ getCurrentEditions: vi.fn() }));
vi.mock('../src/api/rooms', () => ({ getRooms: vi.fn() }));
vi.mock('../src/api/timetables', () => ({
  getClassSectionTimetable: vi.fn(),
  getTeacherTimetable: vi.fn(),
  getRoomTimetable: vi.fn(),
  getTeachers: vi.fn(),
}));

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = new Date();
const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
const MONDAY = iso(monday);
const NEXT_MONDAY = iso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7));
const WEDNESDAY = iso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 2));
const SATURDAY = iso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 5));

const subject = { id: 1, code: 'BD', name: 'Databases', ects: 6, category: { id: 1, name: 'Data' }, degrees: [], weeklySessions: [] };
const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject, teachers: [{ number: 5, name: 'Ana Costa' }], classSections: ['T1', 'T2'] };
const lab: RoomData = { id: 3, code: 'A.101', building: 'Building A', floor: 1, type: 'LAB', capacity: 24, x: 0, y: 0, width: 20, depth: 15, active: true };
const lesson = (classSection: string, startsAt: string, endsAt: string) => ({
  lessonId: 1, subjectEditionId: 7, subjectCode: 'BD', subject: 'Databases', classSection,
  teacherNumber: 5, teacher: 'Ana Costa', roomId: 3, room: 'A.101', startsAt, endsAt,
});
const week = (lessons: TimetableData['lessons'], evaluationSessions: TimetableData['evaluationSessions'] = []): TimetableData =>
  ({ weekStart: MONDAY, lessons, evaluationSessions });

const day = (name: RegExp) => screen.getByRole('list', { name });
const weekdayOf = (date: string) => new RegExp(new Intl.DateTimeFormat('en', { weekday: 'long' }).format(new Date(`${date}T12:00:00`)));
const wednesday = () => day(weekdayOf(WEDNESDAY));
const sunday = /Sunday/;

function renderPage() {
  render(<StudyMatchProvider><StaffTimetablesPage /></StudyMatchProvider>);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getCurrentEditions).mockResolvedValue([edition]);
  vi.mocked(getTeachers).mockResolvedValue([{ number: 5, name: 'Ana Costa', institutionalEmail: 'ana@studymatch.com' }]);
  vi.mocked(getRooms).mockResolvedValue([lab]);
  vi.mocked(getClassSectionTimetable).mockResolvedValue(week([lesson('T1', `${WEDNESDAY}T09:00:00`, `${WEDNESDAY}T11:00:00`)]));
});
afterEach(() => {
  cleanup();
  vi.mocked(getClassSectionTimetable).mockReset();
  vi.mocked(getTeacherTimetable).mockReset();
  vi.mocked(getRoomTimetable).mockReset();
});

describe('view a timetable (staff)', () => {
  it("shows the class section's week with its teacher and room on the right day", async () => {
    renderPage();

    const item = await within(await waitFor(wednesday)).findByText('BD · Databases');
    const card = item.closest('li') as HTMLElement;
    expect(within(card).getByText('09:00 – 11:00')).toBeTruthy();
    expect(within(card).getByText('Ana Costa')).toBeTruthy();
    expect(within(card).getByText('A.101')).toBeTruthy();
    expect(getClassSectionTimetable).toHaveBeenCalledWith(7, 'T1', MONDAY);
  });

  it('picking another class loads its week', async () => {
    renderPage();
    await screen.findByText('BD · Databases');

    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'T2' } });

    await waitFor(() => expect(getClassSectionTimetable).toHaveBeenCalledWith(7, 'T2', MONDAY));
  });

  it("shows a teacher's week with the class and room of each lesson", async () => {
    vi.mocked(getTeacherTimetable).mockResolvedValue(week([lesson('T2', `${WEDNESDAY}T14:00:00`, `${WEDNESDAY}T15:30:00`)]));
    renderPage();

    fireEvent.click(await screen.findByRole('radio', { name: 'Teacher' }));

    const card = (await within(wednesday()).findByText('14:00 – 15:30')).closest('li') as HTMLElement;
    expect(within(card).getByText('T2')).toBeTruthy();
    expect(within(card).getByText('A.101')).toBeTruthy();
    expect(getTeacherTimetable).toHaveBeenCalledWith(5, MONDAY);
  });

  it("shows a room's week with its evaluation sessions and no teacher", async () => {
    vi.mocked(getRoomTimetable).mockResolvedValue(week(
      [{ ...lesson('T1', `${WEDNESDAY}T09:00:00`, `${WEDNESDAY}T11:00:00`), teacherNumber: null, teacher: null }],
      [{ sessionId: 4, assignmentId: 9, assignment: 'Final exam', subjectEditionId: 7, subjectCode: 'BD', subject: 'Databases',
        startsAt: `${WEDNESDAY}T14:00:00`, endsAt: `${WEDNESDAY}T16:00:00` }],
    ));
    renderPage();

    fireEvent.click(await screen.findByRole('radio', { name: 'Room' }));

    const session = (await within(wednesday()).findByText('BD · Final exam')).closest('li') as HTMLElement;
    expect(within(session).getByText('Evaluation session')).toBeTruthy();
    expect(screen.queryByText('Ana Costa')).toBeNull();
    expect(getRoomTimetable).toHaveBeenCalledWith(3, MONDAY);
  });

  it('adds the Saturday when the week has an evaluation session on it', async () => {
    vi.mocked(getRoomTimetable).mockResolvedValue(week([], [{ sessionId: 4, assignmentId: 9, assignment: 'Final exam',
      subjectEditionId: 7, subjectCode: 'BD', subject: 'Databases', startsAt: `${SATURDAY}T10:00:00`, endsAt: `${SATURDAY}T12:00:00` }]));
    renderPage();

    fireEvent.click(await screen.findByRole('radio', { name: 'Room' }));

    expect(await within(await waitFor(() => day(weekdayOf(SATURDAY)))).findByText('BD · Final exam')).toBeTruthy();
    expect(screen.queryByText('Nothing scheduled this week')).toBeNull();
    expect(screen.queryByRole('list', { name: sunday })).toBeNull();
  });

  it('keeps the week Monday to Friday when nothing is on the weekend', async () => {
    renderPage();
    await screen.findByText('BD · Databases');

    expect(screen.queryByRole('list', { name: weekdayOf(SATURDAY) })).toBeNull();
    expect(screen.queryByRole('list', { name: sunday })).toBeNull();
  });

  it('moves between weeks and back to this one', async () => {
    renderPage();
    await screen.findByText('BD · Databases');

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    await waitFor(() => expect(getClassSectionTimetable).toHaveBeenCalledWith(7, 'T1', NEXT_MONDAY));
    fireEvent.click(screen.getByRole('button', { name: 'This week' }));

    await waitFor(() => expect(getClassSectionTimetable).toHaveBeenLastCalledWith(7, 'T1', MONDAY));
    expect((screen.getByRole('button', { name: 'This week' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('an empty week shows the grid with a message', async () => {
    vi.mocked(getClassSectionTimetable).mockResolvedValue(week([]));
    renderPage();

    expect(await screen.findByText('Nothing scheduled this week')).toBeTruthy();
    expect(wednesday()).toBeTruthy();
  });

  it("the backend's error shows with a retry", async () => {
    vi.mocked(getClassSectionTimetable).mockRejectedValue({ code: 'NOT_FOUND' });
    renderPage();

    expect(await screen.findByText(i18n.t('errors.NOT_FOUND'))).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
