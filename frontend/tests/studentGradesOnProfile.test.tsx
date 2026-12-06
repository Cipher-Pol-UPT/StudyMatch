import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherStudentProfilePage } from '../src/pages/teacher/TeacherStudentProfilePage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { GradeSheetData } from '../src/types/grades';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const mocks = vi.hoisted(() => ({ getEditionStudents: vi.fn(), getStudentProfile: vi.fn(), getGradeSheet: vi.fn() }));
vi.mock('../src/api/studentDirectory', () => ({ getEditionStudents: mocks.getEditionStudents, getStudentProfile: mocks.getStudentProfile }));
vi.mock('../src/api/grades', () => ({ getGradeSheet: mocks.getGradeSheet }));

const edition: SubjectEditionData = {
  id: 10, academicYear: 2026, subject: { id: 4, code: 'TQ', name: 'Test Quality' } as SubjectEditionData['subject'],
  teachers: [], classSections: ['T1'],
};
const student = { number: 50001, name: 'Test Ana', classSection: 'T1', personalityProfile: null, categoryLevel: 14, attendance: 90 };
const profile = {
  number: 50001, name: 'Test Ana', banner: null, pfp: null, aboutMe: null, skills: [], interests: [], languages: [],
  links: {}, tutorBadges: [], achievements: [], privateProfile: null,
};
const sheet = (grades: Record<string, number>, finalGrade: number | null): GradeSheetData => ({
  weightsComplete: true,
  assignments: [
    { id: 1, name: 'Test exam', type: 'EXAM', weight: 60, groupWork: false, inUse: true },
    { id: 2, name: 'Test project', type: 'PROJECT', weight: 40, groupWork: true, inUse: true },
  ] as GradeSheetData['assignments'],
  students: [
    { number: 50002, name: 'Test Bruno', classSection: 'T1', grades: { 1: 9, 2: 8 }, finalGrade: 9, status: 'FAILED' },
    { number: 50001, name: 'Test Ana', classSection: 'T1', grades, finalGrade, status: 'IN_PROGRESS' },
  ],
});

function renderPage() {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={['/subject-editions/10/students/50001']}>
        <Routes>
          <Route path="/subject-editions/:id" element={<Outlet context={edition} />}>
            <Route path="students/:number" element={<TeacherStudentProfilePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}
const card = async () => within((await screen.findByRole('heading', { name: 'Grades' })).closest('.sm-card') as HTMLElement);
const row = (scope: ReturnType<typeof within>, term: RegExp) => scope.getByText(term, { selector: 'dt' }).parentElement as HTMLElement;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mocks.getEditionStudents.mockResolvedValue([student]);
  mocks.getStudentProfile.mockResolvedValue(profile);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("a student's grades on their profile from a subject", () => {
  it('shows their grade in each assignment with its weight, and the final grade', async () => {
    mocks.getGradeSheet.mockResolvedValue(sheet({ 1: 15.5, 2: 17 }, 16.1));
    renderPage();

    const grades = await card();
    expect(mocks.getGradeSheet).toHaveBeenCalledWith(10);
    expect(row(grades, /^Test exam/).textContent).toBe('Test exam · 60%15.5');
    expect(row(grades, /^Test project/).textContent).toBe('Test project · 40%17');
    expect(row(grades, /^Final grade/).textContent).toBe('Final grade16.1');
  });

  it('says what is not graded yet, and the final grade waits for every assignment', async () => {
    mocks.getGradeSheet.mockResolvedValue(sheet({ 1: 0 }, null));
    renderPage();

    const grades = await card();
    expect(row(grades, /^Test exam/).textContent).toBe('Test exam · 60%0');
    expect(row(grades, /^Test project/).textContent).toBe('Test project · 40%Not graded yet');
    expect(row(grades, /^Final grade/).textContent).toBe('Final gradeNot graded yet');
  });

  it('says so when the edition has no assignments', async () => {
    mocks.getGradeSheet.mockResolvedValue({ weightsComplete: false, assignments: [], students: [] });
    renderPage();

    expect((await card()).getByText('No assignments yet.')).toBeTruthy();
  });
});
