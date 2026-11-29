import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StudentSubjectPage } from '../src/pages/student/subjects/StudentSubjectPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { ClassmateData, EnrolmentRecordData } from '../src/types/studentDirectory';

const ME = 50003;
const databases: EnrolmentRecordData = {
  subjectEditionId: 7, subjectCode: 'DB', subjectName: 'Databases', ects: 6, academicYear: 2026, classSection: 'T1', status: 'IN_PROGRESS', finalGrade: null,
};
const classmates: ClassmateData[] = [
  { number: 50001, name: 'Ana Costa', classSection: 'T1' },
  { number: ME, name: 'Diogo Student', classSection: 'T1' },
  { number: 50007, name: 'Rui Matos', classSection: 'T2' },
];

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
// the page also asks for the subject's grades (#426), which this file doesn't look at
function backend(answer: () => Response) {
  const fetchMock = vi.fn<typeof fetch>(async input => String(input) === '/api/students/me/subjects' ? json([databases])
    : String(input).endsWith('/grades') ? json({ subject: databases, assignments: [], weightsComplete: false }) : answer());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function openSubject() {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={['/subjects/7']}>
        <Routes>
          <Route path="/subjects/:editionId" element={<StudentSubjectPage me={ME} profilePath="/profile" />} />
          <Route path="/classmates/:number" element={<p>Classmate profile</p>} />
          <Route path="/profile" element={<p>My profile</p>} />
        </Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("a subject's students", () => {
  it('lists only their picture, name and class, and each opens their profile', async () => {
    const fetchMock = backend(() => json(classmates));
    openSubject();

    const ana = await screen.findByRole('link', { name: /Ana Costa/ });
    expect(within(ana).getByText('Class T1')).toBeTruthy();
    expect(within(ana).getByRole('img', { name: 'Ana Costa' }).querySelector('img')?.getAttribute('src')).toBe('/api/students/50001/pfp');
    expect(screen.getByText('2 other students')).toBeTruthy();
    expect(screen.queryByText('50001')).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/subject-editions/7/classmates')).toBe(true);

    fireEvent.click(screen.getByRole('link', { name: /Rui Matos/ }));
    expect(await screen.findByText('Classmate profile')).toBeTruthy();
  });

  it('your own row opens My profile', async () => {
    backend(() => json(classmates));
    openSubject();
    const mine = await screen.findByRole('link', { name: /Diogo Student/ });
    expect(within(mine).getByText('You')).toBeTruthy();
    fireEvent.click(mine);
    expect(await screen.findByText('My profile')).toBeTruthy();
  });

  it("says so when you're the only student", async () => {
    backend(() => json([classmates[1]]));
    openSubject();
    expect(await screen.findByText('Nobody else yet')).toBeTruthy();
  });

  it('not enrolled shows a banner back to My subjects', async () => {
    backend(() => json({ code: 'NOT_FOUND' }, 404));
    openSubject();
    expect(await screen.findByText("This subject isn't one you're enrolled in.")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to My subjects' }).getAttribute('href')).toBe('/subjects');
  });
});
