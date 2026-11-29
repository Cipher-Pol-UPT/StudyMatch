import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StudentInformationPage } from '../src/pages/student/information/StudentInformationPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MyRecordData } from '../src/types/myGrades';

const profile = (attendance: number | null, hasAcademicHistory: boolean) => ({
  number: 50003, name: 'Diogo Student', banner: null, pfp: null, aboutMe: null, skills: [], tutorBadges: [], achievements: [],
  privateProfile: { institutionalEmail: '50003@students.studymatch.com', degree: 'Computer Science', curricularYear: 3,
    personalityProfile: null, attendance, hasAcademicHistory },
});
const withHistory: MyRecordData = {
  averageGrade: 14.090909,
  categoryLevels: [{ categoryId: 2, category: 'Mathematics', level: 13 }, { categoryId: 1, category: 'Programming', level: 15 }],
  history: [
    { subjectEditionId: 2, subjectCode: 'PROG2', subjectName: 'Programming II', ects: 6, academicYear: 2025, classSection: 'T1', status: 'PASSED', finalGrade: 15 },
    { subjectEditionId: 4, subjectCode: 'MAT', subjectName: 'Calculus', ects: 5, academicYear: 2024, classSection: 'T1', status: 'FAILED', finalGrade: 7 },
  ],
};

function backend(record: MyRecordData, me = profile(87.5, true)) {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async input => new Response(JSON.stringify(
    String(input) === '/api/students/me/record' ? record : me), { status: 200 })));
}
function open() {
  render(<StudyMatchProvider><MemoryRouter><StudentInformationPage /></MemoryRouter></StudyMatchProvider>);
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('student information', () => {
  it('shows the degree, the average, a bar per category and every final grade', async () => {
    backend(withHistory);
    open();

    expect(await screen.findByText('14.09 / 20')).toBeTruthy();
    expect(screen.getByText('Computer Science')).toBeTruthy();
    expect(screen.getByText('Year 3')).toBeTruthy();
    expect(screen.getByText('87.5%')).toBeTruthy();
    const bar = screen.getByRole('progressbar', { name: 'Mathematics' });
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]).toEqual(['13', '20']);
    expect(screen.getByRole('progressbar', { name: 'Programming' })).toBeTruthy();

    const rows = within(screen.getByRole('table', { name: 'Academic history' })).getAllByRole('row').slice(1);
    expect(rows.map(row => within(row).getAllByRole('cell').map(cell => cell.textContent))).toEqual([
      ['PROG2 · Programming II', '2025/2026', '6', 'Passed', '15 / 20'],
      ['MAT · Calculus', '2024/2025', '5', 'Failed', '7 / 20'],
    ]);
  });

  it('before the first final grade: no average or levels, and says why', async () => {
    backend({ averageGrade: null, categoryLevels: [], history: [] }, profile(null, false));
    open();

    expect(await screen.findByText('No average yet. It shows once you have your first final grade.')).toBeTruthy();
    expect(screen.getByText(/^No levels yet\./)).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('No finished subjects yet.')).toBeTruthy();
    expect(screen.getByText('Not applicable / no lessons yet')).toBeTruthy();
  });
});
