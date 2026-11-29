import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAcademicYears } from '../src/api/academicYears';
import { generateSchedule, getGeneration, getLatestGeneration, getMoveRequests, getSchedule, getScheduleCheck } from '../src/api/schedules';
import i18n from '../src/i18n';
import { StaffSchedulePage } from '../src/pages/staff/StaffSchedulePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { ScheduleData, ScheduleGenerationData } from '../src/types/schedules';

vi.mock('../src/api/academicYears', () => ({ getAcademicYears: vi.fn() }));
vi.mock('../src/api/schedules', () => ({
  getScheduleCheck: vi.fn(),
  generateSchedule: vi.fn(),
  getGeneration: vi.fn(),
  getLatestGeneration: vi.fn(),
  getSchedule: vi.fn(),
  publishSchedule: vi.fn(),
  getMoveRequests: vi.fn(),
  getMoveOptions: vi.fn(),
  acceptMoveRequest: vi.fn(),
  rejectMoveRequest: vi.fn(),
}));

const YEAR = { startYear: 2026, semesters: { semester1Start: '2026-09-14', semester1End: '2027-01-30', semester2Start: '2099-02-15', semester2End: '2099-06-30' } };
const run = (extra: Partial<ScheduleGenerationData> = {}): ScheduleGenerationData => ({
  id: 'run-1', startYear: 2026, semester: 1, status: 'RUNNING', seconds: 10, startedAt: new Date().toISOString().slice(0, 19),
  finishedAt: null, error: null, nextSeconds: null, ...extra,
});
const set = { degreeId: 1, degree: 'Computer Science', curricularYear: 1, classSection: 'T1' };
const draft: ScheduleData = {
  id: 3, startYear: 2026, semester: 1, status: 'DRAFT', days: 5, gaps: 4, seconds: 10, generatedAt: '2026-11-29T10:00:00',
  entries: [{ subjectEditionId: 7, subject: 'Databases', classSection: 'T1', session: 0, teacherNumber: 5, teacher: 'Ana Costa',
    studentSets: [set], roomId: 3, room: 'A.101', day: 'WEDNESDAY', start: '09:00', end: '11:00' }],
};
const notFound = { code: 'NOT_FOUND' };

function renderPage() {
  render(<StudyMatchProvider><MemoryRouter><StaffSchedulePage /></MemoryRouter></StudyMatchProvider>);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getAcademicYears).mockResolvedValue([YEAR]);
  vi.mocked(getScheduleCheck).mockResolvedValue([]);
  vi.mocked(getLatestGeneration).mockRejectedValue(notFound);
  vi.mocked(getSchedule).mockRejectedValue(notFound);
  vi.mocked(getMoveRequests).mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.mocked(generateSchedule).mockReset();
  vi.mocked(getGeneration).mockReset();
  vi.mocked(getSchedule).mockReset();
});

describe('generate schedule (staff)', () => {
  it("lists what's missing, with a link where there's a page to fix it, and Generate waits for it", async () => {
    vi.mocked(getScheduleCheck).mockResolvedValue([
      { code: 'SUBJECT_WITHOUT_WEEKLY_PLAN', params: { subjectId: 9, subject: 'UX Design' } },
      { code: 'NO_ROOM_OF_TYPE', params: { roomType: 'LAB' } },
      { code: 'NOT_ENOUGH_FREE_SLOTS', params: { teacherNumber: 5, teacher: 'Ana Costa', neededMinutes: 600, freeMinutes: 300 } },
    ]);
    renderPage();

    expect(await screen.findByText('UX Design has no weekly plan.')).toBeTruthy();
    const room = screen.getByText("There's no active room of type lab.").closest('li') as HTMLElement;
    expect(within(room).getByRole('link', { name: 'Fix it' }).getAttribute('href')).toBe('/rooms');
    expect(screen.getByText('Ana Costa needs 600 minutes of classes a week but is free for only 300.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Generate' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('No timetable yet')).toBeTruthy();
  });

  it('runs, shows the time going by, then shows the draft by student set with its penalty', async () => {
    vi.mocked(generateSchedule).mockResolvedValue(run());
    vi.mocked(getGeneration).mockResolvedValue(run({ status: 'DONE' }));
    renderPage();

    await screen.findByText('Everything is ready to generate.');
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));
    expect(await screen.findByText(/of up to 10 s/)).toBeTruthy();
    vi.mocked(getSchedule).mockResolvedValue(draft);

    const lesson = await screen.findByText('Databases', {}, { timeout: 4000 });
    const card = lesson.closest('li') as HTMLElement;
    expect(within(card).getByText('09:00 – 11:00')).toBeTruthy();
    expect(within(card).getByText('T1 · A.101')).toBeTruthy();
    expect(within(card).getByText('Ana Costa')).toBeTruthy();
    expect(screen.getByText('Penalty 4 · found in 10 s')).toBeTruthy();
    expect(generateSchedule).toHaveBeenCalledWith(2026, 1, undefined);
  });

  it('a run already going when the page opens is followed', async () => {
    vi.mocked(getLatestGeneration).mockResolvedValue(run({ seconds: 60 }));
    vi.mocked(getGeneration).mockResolvedValue(run({ seconds: 60 }));
    renderPage();

    expect(await screen.findByText(/of up to 60 s/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Generate' })).toBeNull();
  });

  it('a failed call while it runs shows and asks again', async () => {
    vi.mocked(getLatestGeneration).mockResolvedValue(run());
    vi.mocked(getGeneration).mockRejectedValueOnce({ code: 'SCHEDULE_GENERATION_FAILED' }).mockResolvedValue(run({ status: 'DONE' }));
    renderPage();

    expect(await screen.findByText('Something went wrong while generating the timetable.', {}, { timeout: 4000 })).toBeTruthy();
    vi.mocked(getSchedule).mockResolvedValue(draft);

    expect(await screen.findByText('Databases', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByText('Something went wrong while generating the timetable.')).toBeNull();
    expect(getGeneration).toHaveBeenCalledTimes(2);
  }, 10000);

  it('a run the server lost brings Generate back', async () => {
    vi.mocked(getLatestGeneration).mockResolvedValue(run());
    vi.mocked(getGeneration).mockRejectedValue(notFound);
    renderPage();
    expect(await screen.findByText(/of up to/)).toBeTruthy();

    await waitFor(() => expect(screen.queryByText(/of up to/)).toBeNull(), { timeout: 4000 });
    expect(screen.getByRole('button', { name: 'Generate' })).toBeTruthy();
  });

  it('no timetable in time offers to try again with more time', async () => {
    vi.mocked(getLatestGeneration).mockResolvedValue(run({ status: 'FAILED', error: 'NO_SCHEDULE_IN_TIME', nextSeconds: 20 }));
    vi.mocked(generateSchedule).mockResolvedValue(run({ seconds: 20 }));
    renderPage();

    expect(await screen.findByText('No timetable was found within the time limit.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again with 20 s' }));

    await waitFor(() => expect(generateSchedule).toHaveBeenCalledWith(2026, 1, 20));
  });

  it("the backend's refusal shows in a banner", async () => {
    vi.mocked(generateSchedule).mockRejectedValue({ code: 'SCHEDULE_ALREADY_GENERATING' });
    renderPage();

    await screen.findByText('Everything is ready to generate.');
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByText('A timetable for this semester is already being generated.')).toBeTruthy();
  });

  it('a teacher view shows each class and room of the draft', async () => {
    vi.mocked(getSchedule).mockResolvedValue(draft);
    renderPage();

    fireEvent.click(await screen.findByRole('radio', { name: 'Teacher' }));

    expect((screen.getByLabelText('Teacher') as HTMLSelectElement).value).toBe('5');
    const card = screen.getByText('Databases').closest('li') as HTMLElement;
    expect(within(card).getByText('T1')).toBeTruthy();
    expect(within(card).getByText('A.101')).toBeTruthy();
  });
});
