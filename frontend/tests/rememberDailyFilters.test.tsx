import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffArea } from '../src/pages/staff/StaffArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AttendanceSheetData, HeldLessonData } from '../src/types/attendance';
import type { ScheduleEntryData } from '../src/types/schedules';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'SQ', name: 'Software Quality', ects: 6, category: { id: 1, name: 'Software' }, degrees: [], weeklySessions: [] }, teachers: [], classSections: ['A', 'B'] };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const sheet = (classSection: string, startsAt: string): AttendanceSheetData => ({ classSection, startsAt, recorded: false, students: [] });
// a Friday at 10:00, so the 09:00 lesson has started and the 14:00 one hasn't
const FRIDAY = new Date(2026, 11, 4, 10, 0);
const held = (startsAt: string): HeldLessonData => ({ startsAt, endsAt: null, room: 'A.101', recorded: false });
const entry = (classSection: string, start: string, end: string): ScheduleEntryData => ({
  subjectEditionId: 7, subject: 'Software Quality', classSection, session: 1, teacherNumber: null, teacher: null,
  studentSets: [], roomId: 1, room: 'A.101', day: 'FRIDAY', start, end,
});

// the editions, a published timetable (or none), each class's lessons and the sheet asked for
function backend({ timetable = [entry('B', '09:00:00', '11:00:00'), entry('A', '14:00:00', '16:00:00')] as ScheduleEntryData[] | null } = {}) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input) => {
    const url = new URL(String(input), 'https://test.invalid');
    if (url.pathname === '/api/subject-editions/current') return reply([edition]);
    if (url.pathname === '/api/helpdesk/tickets/') return reply({ openCount: 0, tickets: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } });
    if (url.pathname === '/api/academic-years/') return reply([{ startYear: 2026, semesters: { semester1Start: '2026-09-14', semester1End: '2027-01-30', semester2Start: '2027-02-15', semester2End: '2027-06-30' } }]);
    if (url.pathname === '/api/academic-years/2026/semesters/1/schedule') {
      return timetable ? reply({ id: 1, startYear: 2026, semester: 1, status: 'PUBLISHED', days: 5, gaps: 0, seconds: 1, generatedAt: '2026-09-01T10:00:00', entries: timetable }) : reply({ code: 'NOT_FOUND' }, 404);
    }
    if (url.pathname === '/api/subject-editions/7/attendance/lessons') {
      return reply(url.searchParams.get('classSection') === 'B' ? [held('2026-12-04T09:00:00'), held('2026-11-27T09:00:00')] : [held('2026-12-01T09:00:00')]);
    }
    if (url.pathname === '/api/subject-editions/7/attendance') {
      const startsAt = url.searchParams.get('startsAt') ?? '';
      asked.push(`${url.searchParams.get('classSection')} ${startsAt}`);
      return reply(sheet(url.searchParams.get('classSection') ?? '', startsAt));
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  }));
  return asked;
}

function renderPage(path = '/attendance') {
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><StaffArea currentUser={{ number: 9, name: 'Test Staff', institutionalEmail: 'staff@school.pt', role: 'STAFF', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}
const classSelect = () => screen.findByLabelText('Class') as Promise<HTMLSelectElement>;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe('attendance remembers the daily choices (#536)', () => {
  it('opens on the subject and class chosen last time', async () => {
    backend();
    renderPage();
    fireEvent.change(await classSelect(), { target: { value: 'B' } });
    cleanup();

    renderPage();

    await waitFor(async () => expect((await classSelect()).value).toBe('B'));
  });

  it("opens on the first class when the one saved isn't there any more", async () => {
    localStorage.setItem('sm-attendance-class', JSON.stringify({ editionId: '99', classSection: 'Z' }));
    backend();
    renderPage();

    expect((await classSelect()).value).toBe('A');
  });

  it("lists today's lessons, and one opens its class and lesson in one click", async () => {
    vi.useFakeTimers({ now: FRIDAY, toFake: ['Date'] });
    const asked = backend();
    renderPage();

    const today = within(await screen.findByRole('region', { name: "Today's lessons" }));
    const later = today.getByRole('button', { name: '14:00–16:00 · Software Quality · A · A.101' }) as HTMLButtonElement;
    expect(later.disabled).toBe(true);
    fireEvent.click(today.getByRole('button', { name: '09:00–11:00 · Software Quality · B · A.101' }));

    await waitFor(() => expect(asked).toContain('B 2026-12-04T09:00:00'));
    expect((await classSelect()).value).toBe('B');
  });

  it('leaves the row out without a published timetable', async () => {
    vi.useFakeTimers({ now: FRIDAY, toFake: ['Date'] });
    backend({ timetable: null });
    renderPage();

    await classSelect();
    expect(screen.queryByRole('region', { name: "Today's lessons" })).toBeNull();
  });
});

describe('the students filters apply as they change (#536)', () => {
  function students() {
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input) => {
      const url = new URL(String(input), 'https://test.invalid');
      if (url.pathname === '/api/students/') {
        asked.push(url.search);
        return reply({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
      }
      if (url.pathname === '/api/degrees/') return reply([]);
      if (url.pathname === '/api/helpdesk/tickets/') return reply({ openCount: 0, tickets: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } });
      throw new Error(`Unexpected request: ${url.pathname}`);
    }));
    return asked;
  }

  it('asks again as soon as a choice changes, back on the first page, with no Apply button', async () => {
    const asked = students();
    renderPage('/students?page=2');
    await screen.findByText('No students registered');

    fireEvent.change(screen.getByLabelText('Account status'), { target: { value: 'BLOCKED' } });

    await waitFor(() => expect(asked.at(-1)).toBe('?status=BLOCKED&page=0'));
    expect(screen.queryByRole('button', { name: 'Apply filters' })).toBeNull();
  });

  it('asks with the search once typing stops, not on every key', async () => {
    const asked = students();
    renderPage('/students');
    await screen.findByText('No students registered');
    const before = asked.length;

    const search = screen.getByLabelText('Search by name or number');
    fireEvent.change(search, { target: { value: 'An' } });
    fireEvent.change(search, { target: { value: 'Ana' } });

    await waitFor(() => expect(asked.at(-1)).toBe('?search=Ana&page=0'));
    expect(asked.length).toBe(before + 1);
  });

  it('starts over from the side menu, without the old search coming back', async () => {
    const asked = students();
    renderPage('/students?search=Ana&status=BLOCKED');
    const search = await screen.findByLabelText('Search by name or number') as HTMLInputElement;
    expect(search.value).toBe('Ana');

    fireEvent.click(within(screen.getAllByRole('navigation')[0]).getByRole('link', { name: 'Students' }));

    await waitFor(() => expect(asked.at(-1)).toBe('?page=0'));
    expect(search.value).toBe('');
    // longer than the typing pause, so the old search would be back by now
    await new Promise(resolve => setTimeout(resolve, 400));
    expect(asked.at(-1)).toBe('?page=0');
    expect(search.value).toBe('');
  });
});
