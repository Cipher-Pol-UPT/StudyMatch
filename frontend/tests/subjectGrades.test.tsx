import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StudentSubjectPage } from '../src/pages/student/subjects/StudentSubjectPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MyEditionGradesData } from '../src/types/myGrades';
import type { EnrolmentRecordData } from '../src/types/studentDirectory';

const subject = (changes: Partial<EnrolmentRecordData> = {}): EnrolmentRecordData => ({
  subjectEditionId: 7, subjectCode: 'DB', subjectName: 'Databases', ects: 6, academicYear: 2026, classSection: 'T1',
  status: 'IN_PROGRESS', finalGrade: null, ...changes,
});
const project = { id: 1, name: 'Project', type: 'PROJECT' as const, date: '2026-12-05', weight: 40, grade: 17.25 };
const exam = { id: 2, name: 'Final exam', type: 'EXAM' as const, date: '2027-01-20', weight: 60, grade: 14 };

// the list the page finds the subject in, its grades, and nobody else in it
function backend(grades: MyEditionGradesData | { code: string }, gradesStatus = 200) {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const url = String(input);
    if (url === '/api/students/me/subjects') return new Response(JSON.stringify([grades && 'subject' in grades ? grades.subject : subject()]), { status: 200 });
    if (url === '/api/students/me/subjects/7/grades') return new Response(JSON.stringify(grades), { status: gradesStatus });
    if (url === '/api/subject-editions/7/classmates') return new Response(JSON.stringify([]), { status: 200 });
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function open() {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={['/subjects/7']}>
        <Routes><Route path="/subjects/:editionId" element={<StudentSubjectPage me={50001} profilePath="/profile" />} /></Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}
const table = () => screen.findByRole('table', { name: 'Grades in Databases' });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('a subject\'s grades', () => {
  it('lists each assignment with its type, date, weight and grade, then the final grade', async () => {
    const fetchMock = backend({ subject: subject({ status: 'PASSED', finalGrade: 15.5 }), weightsComplete: true, assignments: [project, exam] });
    open();

    const rows = within(await table()).getAllByRole('row').slice(1);
    expect(rows.map(row => row.textContent)).toEqual(['ProjectProjectDec 5, 202640%17.25 / 20', 'Final examExamJan 20, 202760%14 / 20']);
    expect(screen.getByRole('heading', { level: 2, name: 'Grades' })).toBeTruthy();
    // in the header and under the table
    expect(screen.getAllByText('15.5 / 20')).toHaveLength(2);
    expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/students/me/subjects/7/grades')).toBe(true);
  });

  it('shows the assignments with empty grades when nothing is graded yet', async () => {
    backend({ subject: subject(), weightsComplete: true, assignments: [{ ...project, grade: null }, { ...exam, grade: null }] });
    open();

    expect(within(await table()).getAllByText('Not graded yet')).toHaveLength(2);
    expect(screen.getByText('The final grade shows once every assignment is graded.')).toBeTruthy();
  });

  it('says the weights are not complete when they do not add up to 100%', async () => {
    backend({ subject: subject(), weightsComplete: false, assignments: [project] });
    open();

    await table();
    expect(screen.getByText("No final grade yet: the assignments' weights don't add up to 100% yet.")).toBeTruthy();
  });

  it('shows a banner back to My subjects when the grades are not found', async () => {
    backend({ code: 'NOT_FOUND' }, 404);
    open();

    expect(await screen.findByText("This subject isn't one you're enrolled in.")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to My subjects' }).getAttribute('href')).toBe('/subjects');
    expect(screen.queryByRole('table')).toBeNull();
  });
});
