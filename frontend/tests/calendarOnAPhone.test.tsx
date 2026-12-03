import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { CalendarPage } from '../src/pages/calendar/CalendarPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CalendarEventData } from '../src/types/calendar';

const mocks = vi.hoisted(() => ({ getCalendar: vi.fn(), getMySubjects: vi.fn(), getMySubjectEditions: vi.fn() }));

vi.mock('../src/api/calendar', () => ({ getCalendar: mocks.getCalendar }));
vi.mock('../src/api/enrolments', () => ({ getMySubjects: mocks.getMySubjects }));
vi.mock('../src/api/studentDirectory', () => ({ getMySubjectEditions: mocks.getMySubjectEditions }));

const base = { subjectEditionId: 7, subjectCode: 'BD', subject: 'Databases', allDay: false, classSection: null, room: null };
const lesson: CalendarEventData = {
  ...base, type: 'LESSON', id: 1, title: 'Databases', date: '2026-12-04',
  startsAt: '2026-12-04T09:00:00', endsAt: '2026-12-04T11:00:00', classSection: 'T1', room: 'A.101',
};
// a lesson Staff made by hand: its start and nothing else
const extraLesson: CalendarEventData = {
  ...lesson, id: 2, date: '2026-12-02', startsAt: '2026-12-02T14:00:00', endsAt: null, room: null,
};
const assignment: CalendarEventData = {
  ...base, type: 'ASSIGNMENT', id: 3, title: 'Report', allDay: true, date: '2026-12-04', startsAt: null, endsAt: null,
};
const session: CalendarEventData = {
  ...base, type: 'EVALUATION_SESSION', id: 3, title: 'Report', date: '2026-12-03',
  startsAt: '2026-12-03T10:00:00', endsAt: '2026-12-03T10:30:00', room: 'B.204',
};
const room: CalendarEventData = {
  ...base, type: 'STUDY_ROOM', id: 9, title: 'Databases', subjectEditionId: null, date: '2026-12-04',
  startsAt: '2026-12-04T18:00:00', endsAt: '2026-12-04T19:00:00',
};

function renderCalendar(search: string, role: 'STUDENT' | 'TEACHER' = 'STUDENT') {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[`/calendar${search}`]}><CalendarPage role={role} /></MemoryRouter>
    </StudyMatchProvider>,
  );
}

const lastRequest = () => mocks.getCalendar.mock.calls.at(-1);

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mocks.getCalendar.mockResolvedValue([assignment, lesson, room]);
  mocks.getMySubjects.mockResolvedValue([
    { subjectEditionId: 2, subjectCode: 'PROG1', subjectName: 'Programming I', academicYear: 2025 },
    { subjectEditionId: 7, subjectCode: 'BD', subjectName: 'Databases', academicYear: 2026 },
  ]);
  mocks.getMySubjectEditions.mockResolvedValue([{ id: 7, academicYear: 2026, subject: { code: 'BD', name: 'Databases' } }]);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

// a phone's width, where the week's columns no longer fit
function phone(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }));
}

describe('the calendar on a phone (#510)', () => {
  it('lists every day of the week with its events instead of the timetable', async () => {
    phone(true);
    mocks.getCalendar.mockResolvedValue([extraLesson, session, assignment, lesson]);
    renderCalendar('?view=week&date=2026-12-02');

    const friday = within(await screen.findByRole('region', { name: 'Friday, December 4, 2026' }));
    expect(friday.getAllByRole('button').map(event => event.textContent)).toEqual([
      'All dayReportAssignment · Databases',
      '09:00 – 11:00DatabasesLesson · Class T1 · Room A.101',
    ]);
    expect(within(screen.getByRole('region', { name: 'Wednesday, December 2, 2026' })).getByRole('button', { name: /^14:00/ })).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Sunday, December 6, 2026' })).getByText('Nothing on this day.')).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(7);
    expect(screen.queryByRole('region', { name: 'Your week' })).toBeNull();
  });

  it('moves a week at a time and back to today', async () => {
    phone(true);
    renderCalendar('?view=week&date=2026-12-02');
    await screen.findByRole('heading', { name: /^Nov 30\s–\sDec 6, 2026$/ });

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-07', '2026-12-13', [], undefined]));
    expect(screen.getByRole('heading', { name: /^Dec 7\s–\s13, 2026$/ })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-11-23', '2026-11-29', [], undefined]));
    expect(screen.getByRole('button', { name: 'Today' })).toBeTruthy();
  });

  it('opens an event of the list in its card', async () => {
    phone(true);
    renderCalendar('?view=week&date=2026-12-02');

    fireEvent.click(await screen.findByRole('button', { name: /^09:00 – 11:00Databases/ }));

    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('keeps the timetable on a wider screen', async () => {
    phone(false);
    renderCalendar('?view=week&date=2026-12-02');

    expect(await screen.findByRole('region', { name: 'Your week' })).toBeTruthy();
    expect(screen.queryAllByRole('heading', { level: 3 })).toHaveLength(0);
  });
});
