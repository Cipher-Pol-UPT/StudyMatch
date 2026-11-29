import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { AllGradesPage } from '../src/pages/student/grades/AllGradesPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { MyEditionGradesData } from '../src/types/myGrades';
import type { EnrolmentRecordData } from '../src/types/studentDirectory';

const subject = (subjectEditionId: number, changes: Partial<EnrolmentRecordData>): EnrolmentRecordData => ({
  subjectEditionId, subjectCode: 'DB', subjectName: 'Databases', ects: 6, academicYear: 2026, classSection: 'T1',
  status: 'IN_PROGRESS', finalGrade: null, ...changes,
});
// newest year first, as the backend sends them
const grades: MyEditionGradesData[] = [
  { subject: subject(7, {}), weightsComplete: true, assignments: [
    { id: 1, name: 'Project', type: 'PROJECT', date: '2026-12-05', weight: 50, grade: 17.25 },
    { id: 2, name: 'Final exam', type: 'EXAM', date: '2027-01-20', weight: 50, grade: null },
  ] },
  { subject: subject(3, { subjectCode: 'P1', subjectName: 'Programming I', academicYear: 2025, status: 'PASSED', finalGrade: 16 }), weightsComplete: true,
    assignments: [{ id: 3, name: 'Exam', type: 'EXAM', date: '2026-01-15', weight: 100, grade: 16 }] },
  { subject: subject(4, { subjectCode: 'MAT', subjectName: 'Calculus', academicYear: 2025, status: 'FAILED', finalGrade: 7 }), weightsComplete: true,
    assignments: [{ id: 4, name: 'Exam', type: 'EXAM', date: '2026-01-20', weight: 100, grade: 7 }] },
];

function backend(answer: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(answer), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}
function open(path = '/grades') {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes><Route path="/grades" element={<><AllGradesPage /><Address /></>} /></Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}
const subjects = () => screen.getAllByRole('button').filter(button => button.hasAttribute('aria-expanded'));
const subjectNamed = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('all my grades', () => {
  it('groups the grades by subject, newest year first, with the subjects in progress open', async () => {
    const fetchMock = backend(grades);
    open();

    await screen.findByRole('button', { name: /Databases/ });
    expect(subjects().map(button => button.textContent)).toEqual([
      expect.stringContaining('Databases'), expect.stringContaining('Programming I'), expect.stringContaining('Calculus'),
    ]);
    expect(subjectNamed(/Databases/).getAttribute('aria-expanded')).toBe('true');
    expect(subjectNamed(/Programming I/).getAttribute('aria-expanded')).toBe('false');
    expect(within(subjectNamed(/Programming I/)).getByText('16 / 20')).toBeTruthy();
    expect(screen.getByRole('table', { name: 'Grades in Databases' })).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/students/me/grades');

    fireEvent.click(subjectNamed(/Calculus/));
    expect(await screen.findByRole('table', { name: 'Grades in Calculus' })).toBeTruthy();
  });

  it('filters by year and by status, kept in the address, and Clear filters shows everything again', async () => {
    backend(grades);
    open();
    await screen.findByRole('button', { name: /Databases/ });

    fireEvent.change(screen.getByRole('combobox', { name: 'Academic year' }), { target: { value: '2025' } });
    expect(subjects()).toHaveLength(2);
    fireEvent.click(screen.getByRole('radio', { name: 'Failed' }));
    expect(subjects().map(button => button.textContent)).toEqual([expect.stringContaining('Calculus')]);
    expect(screen.getByTestId('address').textContent).toBe('?year=2025&status=FAILED');

    fireEvent.click(screen.getByRole('radio', { name: 'In progress' }));
    expect(screen.getByText('No subjects match these filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(subjects()).toHaveLength(3);
  });

  it('opens with the filters in the address', async () => {
    backend(grades);
    open('/grades?status=PASSED');
    await screen.findByRole('button', { name: /Programming I/ });
    expect(subjects()).toHaveLength(1);
  });

  it('says so when there are no grades at all', async () => {
    backend([]);
    open();
    expect(await screen.findByText('No grades yet')).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Academic year' })).toBeNull();
  });
});
