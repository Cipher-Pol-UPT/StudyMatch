import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAcademicYears, getNextAcademicYear, startAcademicYear } from '../src/api/academicYears';
import i18n from '../src/i18n';
import { StaffAcademicYearPage } from '../src/pages/staff/StaffAcademicYearPage';
import { suggestedSemesters } from '../src/pages/staff/semesterDates';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AcademicYearData, NextAcademicYearData } from '../src/types/academicYears';

vi.mock('../src/api/academicYears', () => ({
  getAcademicYears: vi.fn(),
  getDaysOff: vi.fn(async () => []),
  addDayOff: vi.fn(),
  removeDayOff: vi.fn(),
  editSemesters: vi.fn(),
  getNextAcademicYear: vi.fn(),
  startAcademicYear: vi.fn(),
}));

const year: AcademicYearData = { startYear: 2096,
  semesters: { semester1Start: '2096-09-15', semester1End: '2097-01-31', semester2Start: '2097-02-15', semester2End: '2097-06-30' } };
const next: NextAcademicYearData = { nextStartYear: 2097, currentStartYear: 2096, unfinishedEnrolments: [] };

const dialog = () => screen.getByRole('dialog');
const startButton = () => within(dialog()).getByRole('button', { name: 'Start 2097/2098' });

function renderPage() {
  render(<StudyMatchProvider><StaffAcademicYearPage /></StudyMatchProvider>);
}

async function openStart(name = 'Start 2097/2098') {
  fireEvent.click(await screen.findByRole('button', { name }));
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getAcademicYears).mockResolvedValue([year]);
  vi.mocked(getNextAcademicYear).mockResolvedValue(next);
});
afterEach(() => {
  cleanup();
  vi.mocked(getAcademicYears).mockReset();
  vi.mocked(getNextAcademicYear).mockReset();
  vi.mocked(startAcademicYear).mockReset();
});

describe('start the academic year', () => {
  it('starts the year the backend worked out, with the suggested dates, and reloads the page', async () => {
    vi.mocked(startAcademicYear).mockResolvedValue({ startYear: 2097, semesters: suggestedSemesters(2097) });
    renderPage();
    expect(await screen.findByText('Starting 2097/2098 ends 2096/2097 as the current year.')).toBeTruthy();
    await openStart();

    expect(within(dialog()).getByText("This can't be undone")).toBeTruthy();
    expect(within(dialog()).getByText(/every student has to take the personality test again/)).toBeTruthy();
    expect((within(dialog()).getByLabelText('Semester 1 starts') as HTMLInputElement).value).toBe('2097-09-15');
    expect(startButton().className).toContain('danger');
    fireEvent.click(startButton());

    await waitFor(() => expect(startAcademicYear).toHaveBeenCalledWith({ startYear: 2097, semesters: suggestedSemesters(2097) }));
    expect(await screen.findByText('2097/2098 started. Students take the personality test again when they log in.')).toBeTruthy();
    await waitFor(() => expect(getAcademicYears).toHaveBeenCalledTimes(2));
    expect(getNextAcademicYear).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('lists the enrolments still without a final grade, and starting still works', async () => {
    vi.mocked(getNextAcademicYear).mockResolvedValue({ ...next, unfinishedEnrolments: [
      { studentNumber: 50001, studentName: 'Ana Silva', subjectCode: 'SQ', subjectName: 'Software Quality', classSection: 'T1' },
      { studentNumber: 50002, studentName: 'Rui Costa', subjectCode: 'DB', subjectName: 'Databases', classSection: 'T2' },
    ] });
    vi.mocked(startAcademicYear).mockResolvedValue({ startYear: 2097, semesters: suggestedSemesters(2097) });
    renderPage();
    await openStart();

    const table = within(dialog()).getByRole('table', { name: '2 enrolments without a final grade' });
    expect(within(table).getByText('Ana Silva')).toBeTruthy();
    expect(within(table).getByText('SQ · Software Quality')).toBeTruthy();
    expect(within(table).getByText('T2')).toBeTruthy();
    expect(within(dialog()).getByText('They stay in 2096/2097 as they are. You can still start the year.')).toBeTruthy();
    expect(startButton().hasAttribute('disabled')).toBe(false);
    fireEvent.click(startButton());

    await waitFor(() => expect(startAcademicYear).toHaveBeenCalledTimes(1));
  });

  it('says so when every enrolment has its final grade', async () => {
    renderPage();
    await openStart();

    expect(within(dialog()).getByText('Every enrolment of 2096/2097 has a final grade.')).toBeTruthy();
    expect(within(dialog()).queryByRole('table')).toBeNull();
  });

  it('with no year yet, the first one is the one the backend gives, with nothing unfinished to list', async () => {
    vi.mocked(getAcademicYears).mockResolvedValue([]);
    vi.mocked(getNextAcademicYear).mockResolvedValue({ nextStartYear: 2026, currentStartYear: null, unfinishedEnrolments: [] });
    renderPage();

    expect(await screen.findByText('2026/2027 will be the first academic year.')).toBeTruthy();
    expect(screen.getByText('No academic year yet')).toBeTruthy();
    await openStart('Start 2026/2027');
    expect((within(dialog()).getByLabelText('Semester 2 ends') as HTMLInputElement).value).toBe('2027-06-30');
    expect(within(dialog()).queryByText(/final grade/)).toBeNull();
  });

  it('someone starting it first shows the banner and reloads the current year', async () => {
    vi.mocked(startAcademicYear).mockRejectedValue({ code: 'ACADEMIC_YEAR_NOT_NEXT' });
    renderPage();
    await openStart();
    vi.mocked(getAcademicYears).mockResolvedValue([{ startYear: 2097, semesters: suggestedSemesters(2097) }, year]);
    vi.mocked(getNextAcademicYear).mockResolvedValue({ ...next, nextStartYear: 2098, currentStartYear: 2097 });
    fireEvent.click(startButton());

    expect(await within(dialog()).findByText(i18n.t('errors.ACADEMIC_YEAR_NOT_NEXT'))).toBeTruthy();
    expect(await screen.findByText('2097/2098')).toBeTruthy();
    expect(screen.getByText('Starting 2098/2099 ends 2097/2098 as the current year.')).toBeTruthy();
  });
});
