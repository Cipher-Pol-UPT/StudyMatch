import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffArea } from '../src/pages/staff/StaffArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AttendanceRow, AttendanceSheetData, HeldLessonData } from '../src/types/attendance';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'SQ', name: 'Software Quality', ects: 6, category: { id: 1, name: 'Software' }, degrees: [], weeklySessions: [] }, teachers: [], classSections: ['A', 'B'] };
const student: AttendanceRow = { number: 50001, name: 'Ana Silva', absent: false, justified: false, attendance: 1, statute: false };
const sheet = (startsAt: string, recorded = false): AttendanceSheetData => ({ classSection: 'A', startsAt, recorded, students: [student] });
const NEWEST: HeldLessonData = { startsAt: '2026-11-26T09:00:00', endsAt: '2026-11-26T11:00:00', room: 'A.101', recorded: false };
const OLDER: HeldLessonData = { startsAt: '2026-11-19T09:00:00', endsAt: '2026-11-19T11:00:00', room: 'A.101', recorded: true };
const EXTRA: HeldLessonData = { startsAt: '2026-11-20T14:00:00', endsAt: null, room: null, recorded: true };
const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

// the class's lessons, then the sheet of whichever lesson is asked, and saving it
function backend(lessons: HeldLessonData[]) {
  const asked: string[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    if (url.pathname === '/api/subject-editions/current') return reply([edition]);
    if (url.pathname === '/api/helpdesk/tickets/') return reply({ openCount: 0, tickets: { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 } });
    if (url.pathname === '/api/subject-editions/7/attendance/lessons') return reply(lessons);
    if (url.pathname === '/api/subject-editions/7/attendance') {
      if (init?.method === 'PUT') return reply(sheet(JSON.parse(String(init.body)).startsAt, true));
      const startsAt = url.searchParams.get('startsAt') ?? '';
      asked.push(startsAt);
      return reply(sheet(startsAt, lessons.some(lesson => lesson.startsAt === startsAt && lesson.recorded)));
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  }));
  return asked;
}

function renderPage() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/attendance']}><StaffArea currentUser={{ number: 9, name: 'Test Staff', institutionalEmail: 'staff@school.pt', role: 'STAFF', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}
const lessonSelect = () => screen.findByLabelText(i18n.t('attendance.lesson')) as Promise<HTMLSelectElement>;
const optionTexts = (select: HTMLSelectElement) => [...select.options].map(option => option.textContent);

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('attendance from the schedule (staff)', () => {
  it("lists the class's lessons newest first and opens the newest, with no date to type", async () => {
    const asked = backend([NEWEST, OLDER, EXTRA]);
    renderPage();

    const select = await lessonSelect();
    const options = optionTexts(select);
    expect(options[0]).toContain('09:00–11:00 · A.101');
    expect(options[0]).not.toContain('Registered');
    expect(options[1]).toContain('Registered');
    expect(options[2]).toMatch(/, 14:00 · Extra lesson · Registered$/);
    expect(options[3]).toBe('Other time (an extra lesson)');
    expect(await screen.findByRole('checkbox', { name: i18n.t('attendance.absentLabel', { name: 'Ana Silva' }) })).toBeTruthy();
    expect(asked).toEqual([NEWEST.startsAt]);
    expect(screen.queryByLabelText(i18n.t('rooms.date'))).toBeNull();
  });

  it('picking an older lesson opens its record to correct it', async () => {
    const asked = backend([NEWEST, OLDER]);
    renderPage();

    fireEvent.change(await lessonSelect(), { target: { value: OLDER.startsAt.slice(0, 16) } });

    expect(await screen.findByText(i18n.t('attendance.recordedTitle'))).toBeTruthy();
    expect(asked).toContain(OLDER.startsAt);
  });

  it('saving a lesson marks it Registered in the list', async () => {
    backend([NEWEST, OLDER]);
    renderPage();

    fireEvent.click(await screen.findByRole('checkbox', { name: i18n.t('attendance.absentLabel', { name: 'Ana Silva' }) }));
    fireEvent.click(screen.getByRole('button', { name: i18n.t('attendance.save', { count: 1 }) }));

    expect(await screen.findByText(i18n.t('attendance.saved', { count: 1 }))).toBeTruthy();
    expect(optionTexts(await lessonSelect())[0]).toContain('Registered');
  });

  it('Other time takes a typed date and time for an extra lesson', async () => {
    const asked = backend([NEWEST]);
    renderPage();

    fireEvent.change(await lessonSelect(), { target: { value: 'other' } });
    fireEvent.change(await screen.findByLabelText(i18n.t('rooms.date')), { target: { value: '2026-11-27' } });
    fireEvent.change(screen.getByLabelText(i18n.t('rooms.start')), { target: { value: '16:00' } });

    expect(await screen.findByRole('checkbox', { name: i18n.t('attendance.absentLabel', { name: 'Ana Silva' }) })).toBeTruthy();
    expect(asked).toContain('2026-11-27T16:00:00');
  });

  it('a class with no lessons yet goes straight to the date and time', async () => {
    backend([]);
    renderPage();

    expect(await screen.findByLabelText(i18n.t('rooms.date'))).toBeTruthy();
    expect(screen.queryByLabelText(i18n.t('attendance.lesson'))).toBeNull();
    expect(screen.getByText(i18n.t('attendance.noLessonsBody'))).toBeTruthy();
  });
});
