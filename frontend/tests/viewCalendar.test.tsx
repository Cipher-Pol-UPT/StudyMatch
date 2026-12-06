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

const base = { subjectEditionId: 7, subjectCode: 'BD', subject: 'Databases', allDay: false, classSection: null, room: null, open: null, description: null };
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
  startsAt: '2026-12-04T18:00:00', endsAt: '2026-12-04T19:00:00', open: false, description: 'Joins and indexes',
};
// one open to students outside the subject
const openRoom: CalendarEventData = {
  ...room, id: 10, startsAt: '2026-12-04T20:00:00', endsAt: '2026-12-04T21:00:00', open: true, description: 'Normal forms for anyone',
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

describe('view calendar', () => {
  it("the month loads its six weeks and lists the picked day's events, the all-day ones first", async () => {
    renderCalendar('?date=2026-12-04');

    const day = within(await screen.findByRole('region', { name: 'Friday, December 4, 2026' }));
    expect(mocks.getCalendar).toHaveBeenCalledWith('2026-11-30', '2027-01-10', [], undefined);
    const events = await day.findAllByRole('button');
    expect(events.map(event => event.textContent)).toEqual([
      'All dayReportAssignment · Databases',
      '09:00 – 11:00DatabasesLesson · Class T1 · Room A.101',
      '18:00 – 19:00DatabasesStudyRoom',
    ]);
    // the days with events say how many
    expect(screen.getByRole('button', { name: 'Friday, December 4, 2026, 3 events' })).toBeTruthy();
  });

  it('an open StudyRoom says so in the list and in its card, a closed one only in its card', async () => {
    mocks.getCalendar.mockResolvedValue([room, openRoom]);
    renderCalendar('?date=2026-12-04');

    const day = within(await screen.findByRole('region', { name: 'Friday, December 4, 2026' }));
    expect((await day.findAllByRole('button')).map(event => event.textContent)).toEqual([
      '18:00 – 19:00DatabasesStudyRoom',
      '20:00 – 21:00DatabasesStudyRoom · Open',
    ]);

    fireEvent.click(day.getByRole('button', { name: /^20:00 – 21:00/ }));
    let card = within(screen.getByRole('dialog', { name: 'Databases' }));
    expect(card.getByText('StudyRoom · Open')).toBeTruthy();
    expect(card.getByText('Students of this subject, and others with it in their degree or enrolment history')).toBeTruthy();
    expect(card.getByText('Normal forms for anyone')).toBeTruthy();
    expect(card.getByRole('link', { name: 'See in StudyRooms' }).getAttribute('href')).toBe('/study-rooms');
    fireEvent.click(card.getByRole('button', { name: 'Close' }));

    fireEvent.click(day.getByRole('button', { name: /^18:00 – 19:00/ }));
    card = within(await screen.findByRole('dialog', { name: 'Databases' }));
    expect(card.getByText('Students of this subject')).toBeTruthy();
    expect(card.getByText('Joins and indexes')).toBeTruthy();
    expect(card.queryByText(/· Open/)).toBeNull();
  });

  it("a lesson's card has no who-can-join or description rows", async () => {
    renderCalendar('?date=2026-12-04');

    fireEvent.click(await screen.findByRole('button', { name: /^09:00 – 11:00/ }));

    const card = within(screen.getByRole('dialog', { name: 'Databases' }));
    expect(card.queryByText('Who can join')).toBeNull();
    expect(card.queryByText('Description')).toBeNull();
  });

  it('picking another day shows its events, and the next month loads its own weeks', async () => {
    mocks.getCalendar.mockResolvedValue([session]);
    renderCalendar('?date=2026-12-04');

    fireEvent.click(await screen.findByRole('button', { name: 'Thursday, December 3, 2026, 1 event' }));
    expect(await within(screen.getByRole('region', { name: 'Thursday, December 3, 2026' })).findByText('Report')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-28', '2027-02-07', [], undefined]));
  });

  it('opening an event shows its card with a link to its subject', async () => {
    renderCalendar('?date=2026-12-04');

    fireEvent.click(await screen.findByRole('button', { name: /^09:00 – 11:00/ }));

    const card = within(screen.getByRole('dialog', { name: 'Databases' }));
    expect(card.getByText('Lesson')).toBeTruthy();
    expect(card.getByText('Friday, December 4')).toBeTruthy();
    expect(card.getByText('09:00 – 11:00')).toBeTruthy();
    expect(card.getByText('T1')).toBeTruthy();
    expect(card.getByText('A.101')).toBeTruthy();
    expect(card.getByRole('link', { name: 'Show on the map' }).getAttribute('href')).toBe('/map?room=A.101');
    expect(card.getByRole('link', { name: 'Open the subject' }).getAttribute('href')).toBe('/subjects/7');
  });

  it('the week shows the timed events on its grid and the all-day ones above, each opening its card', async () => {
    mocks.getCalendar.mockResolvedValue([extraLesson, session, assignment, lesson]);
    renderCalendar('?view=week&date=2026-12-03');

    const week = within(await screen.findByRole('region', { name: 'Your week' }));
    expect(mocks.getCalendar).toHaveBeenCalledWith('2026-11-30', '2026-12-06', [], undefined);
    expect(await week.findByRole('button', { name: /^14:00Databases/ })).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'All day this week' })).getByRole('button', { name: /^Fri, Dec 4Report/ })).toBeTruthy();

    fireEvent.click(week.getByRole('button', { name: /^10:00 – 10:30Report/ }));
    const card = within(screen.getByRole('dialog', { name: 'Report' }));
    expect(card.getByText('Evaluation session · Databases')).toBeTruthy();
    expect(card.getByText('B.204')).toBeTruthy();
    expect(card.getByRole('link', { name: 'Show on the map' }).getAttribute('href')).toBe('/map?room=B.204');

    fireEvent.click(card.getByRole('button', { name: 'Close' }));
    fireEvent.click(week.getByRole('button', { name: /^14:00Databases/ }));
    // a lesson made by hand has only its start
    const lessonCard = within(screen.getByRole('dialog', { name: 'Databases' }));
    expect(lessonCard.getByText('14:00')).toBeTruthy();
    expect(lessonCard.queryByRole('link', { name: 'Show on the map' })).toBeNull();
  });

  it('on a phone the week is a list day by day, with no grid to scroll sideways', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    mocks.getCalendar.mockResolvedValue([extraLesson, session, assignment, lesson]);
    renderCalendar('?view=week&date=2026-12-03');

    const week = within(await screen.findByRole('region', { name: 'Your week' }));
    expect(await week.findByRole('heading', { name: 'Wednesday, December 2' })).toBeTruthy();
    expect(week.getAllByRole('heading').map(heading => heading.textContent)).toEqual([
      'Monday, November 30', 'Tuesday, December 1', 'Wednesday, December 2', 'Thursday, December 3', 'Friday, December 4',
      'Saturday, December 5', 'Sunday, December 6',
    ]);
    // the weekend has nothing, and is still there to look at
    expect(within(week.getByRole('region', { name: 'Sunday, December 6' })).getByText('Nothing on this day.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'All day this week' })).toBeNull();
    const friday = within(week.getByRole('region', { name: 'Friday, December 4' }));
    expect(friday.getAllByRole('button').map(event => event.textContent)).toEqual([
      'All dayReportAssignment · Databases', '09:00 – 11:00DatabasesLesson · Class T1 · Room A.101',
    ]);
    fireEvent.click(friday.getByRole('button', { name: /^09:00 – 11:00Databases/ }));
    expect(screen.getByRole('dialog', { name: 'Databases' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(week.getByRole('button', { name: 'Next week' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-07', '2026-12-13', [], undefined]));
  });

  it('the day moves one day at a time', async () => {
    renderCalendar('?view=day&date=2026-12-04');

    expect(await screen.findByRole('heading', { name: 'Friday, December 4, 2026' })).toBeTruthy();
    expect(mocks.getCalendar).toHaveBeenCalledWith('2026-12-04', '2026-12-04', [], undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Next day' }));

    expect(await screen.findByRole('heading', { name: 'Saturday, December 5, 2026' })).toBeTruthy();
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-05', '2026-12-05', [], undefined]));
  });

  it('the filters ask for the chosen types and subject, and stay while moving between periods', async () => {
    renderCalendar('?view=day&date=2026-12-04');

    fireEvent.click(await screen.findByRole('button', { name: 'StudyRoom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Assignment' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-04', '2026-12-04', ['LESSON', 'EVALUATION_SESSION'], undefined]));

    // only this year's subjects
    await screen.findByRole('option', { name: 'BD · Databases' });
    expect(screen.queryByRole('option', { name: 'PROG1 · Programming I' })).toBeNull();
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: '7' } });
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-04', '2026-12-04', ['LESSON', 'EVALUATION_SESSION'], 7]));

    fireEvent.click(screen.getByRole('button', { name: 'Next day' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-05', '2026-12-05', ['LESSON', 'EVALUATION_SESSION'], 7]));
    fireEvent.click(screen.getByRole('radio', { name: 'Week' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-11-30', '2026-12-06', ['LESSON', 'EVALUATION_SESSION'], 7]));
  });

  it("the last type shown can't be turned off, and turning every type back on asks for all of them", async () => {
    renderCalendar('?view=day&date=2026-12-04&type=LESSON');

    const only = await screen.findByRole('button', { name: 'Lesson' }) as HTMLButtonElement;
    expect(only.disabled).toBe(true);
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-04', '2026-12-04', ['LESSON'], undefined]));

    fireEvent.click(screen.getByRole('button', { name: 'Assignment' }));
    fireEvent.click(screen.getByRole('button', { name: 'Evaluation session' }));
    fireEvent.click(screen.getByRole('button', { name: 'StudyRoom' }));
    await waitFor(() => expect(lastRequest()).toEqual(['2026-12-04', '2026-12-04', [], undefined]));
  });

  it('an empty period says so, and says when it is the filters', async () => {
    mocks.getCalendar.mockResolvedValue([]);
    renderCalendar('?view=week&date=2026-12-04');

    expect(await screen.findByText('Nothing on your calendar')).toBeTruthy();
    expect(screen.getByText("There's nothing this week. Move to another one, or change the filters.")).toBeTruthy();
    // the week stays, empty
    expect(screen.getByRole('region', { name: 'Your week' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Lesson' }));
    expect(await screen.findByText('Nothing matches these filters')).toBeTruthy();
  });

  it('an empty day or month says it once, above the view, and a free day in a busy month says it under the day', async () => {
    mocks.getCalendar.mockResolvedValue([]);
    renderCalendar('?view=day&date=2026-12-04');

    expect(await screen.findByText("There's nothing this day. Move to another one, or change the filters.")).toBeTruthy();
    expect(screen.queryByText('Nothing on this day.')).toBeNull();
    cleanup();

    renderCalendar('?date=2026-12-04');
    expect(await screen.findByText("There's nothing this month. Move to another one, or change the filters.")).toBeTruthy();
    expect(screen.queryByText('Nothing on this day.')).toBeNull();
    cleanup();

    mocks.getCalendar.mockResolvedValue([lesson]);
    renderCalendar('?date=2026-12-07');
    expect(await screen.findByText('Nothing on this day.')).toBeTruthy();
    expect(screen.queryByText('Nothing on your calendar')).toBeNull();
  });

  it("the backend's error shows in a banner that tries again", async () => {
    mocks.getCalendar.mockRejectedValueOnce({ code: 'CALENDAR_PERIOD_INVALID', params: { max: 42 } });
    renderCalendar('?date=2026-12-04');

    expect((await screen.findByRole('alert')).textContent).toContain('Pick a period of up to 42 days, ending on or after the day it starts.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Friday, December 4, 2026, 3 events' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it("a teacher has no StudyRooms to filter, and an event opens the subject's tab it belongs to", async () => {
    mocks.getCalendar.mockResolvedValue([
      { ...lesson, date: '2026-12-03', startsAt: '2026-12-03T09:00:00', endsAt: '2026-12-03T11:00:00' }, session,
    ]);
    renderCalendar('?view=day&date=2026-12-03', 'TEACHER');

    expect(await screen.findByRole('button', { name: 'Lesson' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'StudyRoom' })).toBeNull();
    expect(await screen.findByRole('option', { name: 'BD · Databases' })).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: /^10:00 – 10:30Report/ }));
    expect(screen.getByRole('link', { name: 'Open the sessions' }).getAttribute('href')).toBe('/subject-editions/7/assignments/3/sessions');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    fireEvent.click(screen.getByRole('button', { name: /^09:00 – 11:00Databases/ }));
    expect(screen.getByRole('link', { name: 'Open the students' }).getAttribute('href')).toBe('/subject-editions/7/students');
  });

  it('two sessions of one assignment at the same time in different rooms are two events', async () => {
    mocks.getCalendar.mockResolvedValue([session, { ...session, room: 'B.205' }]);
    renderCalendar('?view=week&date=2026-12-03', 'TEACHER');

    const week = within(await screen.findByRole('region', { name: 'Your week' }));
    const sessions = await week.findAllByRole('button', { name: /^10:00 – 10:30Report/ });
    expect(sessions).toHaveLength(2);
    // each opens its own card, with its own room
    fireEvent.click(sessions[0]);
    expect(within(screen.getByRole('dialog', { name: 'Report' })).getByText('B.204')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(sessions[1]);
    expect(within(screen.getByRole('dialog', { name: 'Report' })).getByText('B.205')).toBeTruthy();
  });
});
