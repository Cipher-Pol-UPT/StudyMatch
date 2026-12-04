import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { HomePage } from '../src/pages/home/HomePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CalendarEventData } from '../src/types/calendar';
import type { CurrentUser } from '../src/types/currentUser';

vi.mock('../src/api/notes', () => ({ getNotes: vi.fn(async () => []) }));
// the home's own layout is tested in homeLayout.test.tsx, here it's the default one
vi.mock('../src/api/homeLayout', () => ({ getHomeLayout: vi.fn(async () => ({ cards: [] })), saveHomeLayout: vi.fn() }));

const student: CurrentUser = {
  number: 45123, name: 'Ana Silva', institutionalEmail: '45123@studymatch.com',
  role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false,
};
const thisWeek = '/api/calendar?from=2026-11-23&to=2026-11-29';
const nextWeek = '/api/calendar?from=2026-11-30&to=2026-12-06';
const eventDetails = { id: 7, subjectEditionId: 1, subjectCode: 'CS', subject: 'Computer Science',
  allDay: false, endsAt: null, classSection: null, room: null };
const events: CalendarEventData[] = [
  { ...eventDetails, type: 'ASSIGNMENT', title: 'Essay', date: '2026-11-23', startsAt: null, allDay: true },
  { ...eventDetails, type: 'LESSON', title: 'Algorithms', date: '2026-11-23', startsAt: '2026-11-23T10:00:00' },
  { ...eventDetails, type: 'EVALUATION_SESSION', title: 'Oral exam', date: '2026-11-25', startsAt: '2026-11-25T14:00:00' },
  { ...eventDetails, type: 'STUDY_ROOM', title: 'Calculus', date: '2026-11-29', startsAt: '2026-11-29T16:00:00', subjectEditionId: null },
];

function renderHome() {
  render(<StudyMatchProvider><MemoryRouter>
    <HomePage currentUser={student} profile={null} />
  </MemoryRouter></StudyMatchProvider>);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.setSystemTime(new Date(2026, 10, 29, 12));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('student home calendar', () => {
  it('shows all four event types in the current week and links to the calendar', async () => {
    const busyWeek = [...events,
      { ...events[1], id: 8, title: 'Programming' }, { ...events[1], id: 9, title: 'Last lesson' },
    ];
    const fetchApi = vi.fn(async () => Response.json(busyWeek));
    vi.stubGlobal('fetch', fetchApi);
    renderHome();

    const monday = await screen.findByRole('cell', { name: /Monday, November 23/i });
    await within(monday).findByText(/Essay.*Assignment.*All day/);
    expect(within(monday).getByText(/Algorithms.*Lesson/)).toBeTruthy();
    expect(screen.getByText(/Oral exam.*Evaluation session/)).toBeTruthy();
    expect(screen.getByText(/Calculus.*StudyRoom/)).toBeTruthy();
    expect(within(monday).getByText('+1 more')).toBeTruthy();
    expect(fetchApi).toHaveBeenCalledWith(thisWeek, expect.objectContaining({ method: 'GET' }));
    expect(screen.getByRole('link', { name: 'See all' }).getAttribute('href')).toBe('/calendar');
  });

  it('keeps the calendar grid visible when the week is empty', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([])));
    renderHome();

    expect(await screen.findByText('Nothing scheduled this week.')).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Task calendar' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('loads the week shown and retries a backend error for that week', async () => {
    const fetchApi = vi.fn(async (url: string) => {
      if (url === thisWeek) return Response.json(events);
      if (url === nextWeek) {
        return fetchApi.mock.calls.filter(([path]) => path === nextWeek).length === 1
          ? Response.json({ code: 'CALENDAR_PERIOD_INVALID', params: { max: 42 } }, { status: 400 })
          : Response.json([]);
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal('fetch', fetchApi);
    renderHome();
    await screen.findByText(/Calculus.*StudyRoom/);

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect((await screen.findByRole('alert')).textContent).toContain('42 days');
    expect(screen.queryByText(/Calculus.*StudyRoom/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Nothing scheduled this week.')).toBeTruthy();
    expect(fetchApi.mock.calls.filter(([url]) => url === nextWeek)).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(await screen.findByText(/Calculus.*StudyRoom/)).toBeTruthy();
  });
});
