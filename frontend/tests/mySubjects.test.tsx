import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { MySubjectsPage } from '../src/pages/student/subjects/MySubjectsPage';
import { StudentSubjectPage } from '../src/pages/student/subjects/StudentSubjectPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { EnrolmentRecordData } from '../src/types/studentDirectory';

const row = (subjectEditionId: number, changes: Partial<EnrolmentRecordData>): EnrolmentRecordData => ({
  subjectEditionId, subjectCode: 'DB', subjectName: 'Databases', ects: 6, academicYear: 2026, classSection: 'T1',
  status: 'IN_PROGRESS', finalGrade: null, ...changes,
});
// newest year first, as the backend sends them
const subjects = [
  row(7, {}),
  row(8, { subjectCode: 'WEB', subjectName: 'Web Programming', classSection: 'T2' }),
  row(3, { subjectCode: 'P1', subjectName: 'Programming I', academicYear: 2025, status: 'PASSED', finalGrade: 16 }),
  row(4, { subjectCode: 'MAT', subjectName: 'Calculus', academicYear: 2025, status: 'FAILED', finalGrade: 7 }),
];

// a subject's page also asks for its grades, which this file doesn't look at
function backend(answer: unknown) {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const grades = { subject: subjects[0], assignments: [], weightsComplete: false };
    return new Response(JSON.stringify(String(input).endsWith('/grades') ? grades : answer), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderAt(path: string) {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/subjects" element={<MySubjectsPage />} />
          <Route path="/subjects/:editionId" element={<StudentSubjectPage />} />
        </Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('my subjects', () => {
  it('lists every subject by academic year, newest first, with its class, status and final grade', async () => {
    const fetchMock = backend(subjects);
    renderAt('/subjects');

    await screen.findByText('Databases');
    const years = ['2026/2027', '2025/2026'].map(name => screen.getByRole('region', { name }));
    expect(years[0].compareDocumentPosition(years[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(years[0]).getAllByRole('link').map(link => link.querySelector('h3')?.textContent)).toEqual(['Databases', 'Web Programming']);

    const databases = screen.getByRole('link', { name: /Databases/ });
    expect(within(databases).getByText('6 ECTS · class T1')).toBeTruthy();
    expect(within(databases).getByText('In progress')).toBeTruthy();
    expect(within(databases).getByText('No final grade yet')).toBeTruthy();
    expect(within(screen.getByRole('link', { name: /Programming I/ })).getByText('16 / 20')).toBeTruthy();
    expect(within(screen.getByRole('link', { name: /Calculus/ })).getByText('Failed')).toBeTruthy();
    expect(String(fetchMock.mock.calls[0][0])).toBe('/api/students/me/subjects');
  });

  it('says so when you are not enrolled in anything', async () => {
    backend([]);
    renderAt('/subjects');
    expect(await screen.findByText('No subjects yet')).toBeTruthy();
  });

  it('opens a subject with its details', async () => {
    backend(subjects);
    renderAt('/subjects');
    fireEvent.click(await screen.findByRole('link', { name: /Programming I/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Programming I' })).toBeTruthy();
    expect(screen.getByText('2025/2026')).toBeTruthy();
    expect(screen.getByText('Passed')).toBeTruthy();
    expect(screen.getByText('16 / 20')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'My subjects' }).getAttribute('href')).toBe('/subjects');
  });

  it("a subject you're not enrolled in shows a banner back to the list", async () => {
    backend(subjects);
    renderAt('/subjects/99');
    expect(await screen.findByText("This subject isn't one you're enrolled in.")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to My subjects' }).getAttribute('href')).toBe('/subjects');
  });
});
