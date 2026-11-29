import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAcademicYears } from '../src/api/academicYears';
import { getLatestGeneration, getSchedule, getScheduleCheck, publishSchedule } from '../src/api/schedules';
import i18n from '../src/i18n';
import { StaffSchedulePage } from '../src/pages/staff/StaffSchedulePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { ScheduleData } from '../src/types/schedules';

vi.mock('../src/api/academicYears', () => ({ getAcademicYears: vi.fn() }));
vi.mock('../src/api/schedules', () => ({
  getScheduleCheck: vi.fn(),
  generateSchedule: vi.fn(),
  getGeneration: vi.fn(),
  getLatestGeneration: vi.fn(),
  getSchedule: vi.fn(),
  publishSchedule: vi.fn(),
  // the move requests card under the timetable (#350), none here
  getMoveRequests: vi.fn(async () => []),
  getMoveOptions: vi.fn(),
  acceptMoveRequest: vi.fn(),
  rejectMoveRequest: vi.fn(),
}));

const YEAR = { startYear: 2026, semesters: { semester1Start: '2026-09-14', semester1End: '2027-01-30', semester2Start: '2099-02-15', semester2End: '2099-06-30' } };
const timetable = (status: 'DRAFT' | 'PUBLISHED'): ScheduleData => ({
  id: status === 'DRAFT' ? 4 : 3, startYear: 2026, semester: 1, status, days: 5, gaps: 4, seconds: 10, generatedAt: '2026-11-29T10:00:00',
  entries: [{ subjectEditionId: 7, subject: 'Databases', classSection: 'T1', session: 0, teacherNumber: 5, teacher: 'Ana Costa',
    studentSets: [{ degreeId: 1, degree: 'Computer Science', curricularYear: 1, classSection: 'T1' }], roomId: 3, room: 'A.101',
    day: 'WEDNESDAY', start: '09:00', end: '11:00' }],
});
const notFound = { code: 'NOT_FOUND' };

// the semester's timetables: published becomes the draft once Publish goes through
function timetables(draft: boolean, published: boolean) {
  const state = { draft, published };
  vi.mocked(getSchedule).mockImplementation(async (_year, _semester, status) => {
    if (status === 'DRAFT' && state.draft) return timetable('DRAFT');
    if (status === 'PUBLISHED' && state.published) return timetable('PUBLISHED');
    throw notFound;
  });
  vi.mocked(publishSchedule).mockImplementation(async () => { state.draft = false; state.published = true; });
}

function renderPage() {
  render(<StudyMatchProvider><MemoryRouter><StaffSchedulePage /></MemoryRouter></StudyMatchProvider>);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getAcademicYears).mockResolvedValue([YEAR]);
  vi.mocked(getScheduleCheck).mockResolvedValue([]);
  vi.mocked(getLatestGeneration).mockRejectedValue(notFound);
});
afterEach(() => {
  cleanup();
  vi.mocked(getSchedule).mockReset();
  vi.mocked(publishSchedule).mockReset();
});

describe('publish schedule (staff)', () => {
  it('asks first, then publishes the draft and shows it as published', async () => {
    timetables(true, false);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText("The semester's lessons are created from it, and the teachers and students are notified.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Timetable published.')).toBeTruthy();
    expect(publishSchedule).toHaveBeenCalledWith(2026, 1);
    expect(await screen.findByRole('heading', { name: 'Published timetable' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });

  it('says only upcoming lessons without attendance change when it replaces a published timetable', async () => {
    timetables(true, true);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/It replaces the published timetable\. Only upcoming lessons without attendance change/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText('Timetable published.')).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Published timetable' })).toBeTruthy();
  });

  it('cancelling keeps the draft', async () => {
    timetables(true, false);
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(publishSchedule).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Draft timetable' })).toBeTruthy();
  });

  it("shows the backend's error in the banner", async () => {
    timetables(true, false);
    vi.mocked(publishSchedule).mockRejectedValue({ code: 'NO_DRAFT_SCHEDULE' });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish' }));

    expect(await screen.findByText("There's no draft timetable to publish. Generate one first.")).toBeTruthy();
  });

  it('a published timetable has no Publish button', async () => {
    timetables(false, true);
    renderPage();

    expect(await screen.findByRole('heading', { name: 'Published timetable' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });
});
