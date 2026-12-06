import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherTutorApplicationsPage } from '../src/pages/teacher/TeacherTutorApplicationsPage';
import { TutorApplicationsPendingContext, useTutorApplicationsPendingCount } from '../src/pages/teacher/tutorApplicationsPending';
import { StudyMatchProvider } from '../src/studymatch-ui';

const applicant = {
  applicationId: 31, studentNumber: 50001, studentName: 'Ana Silva', finalGrade: 19, position: 2,
  motivation: 'I help my classmates with the labs.',
  previousRatings: [{ subject: 'Programming I', averageRating: 4.5, ratingCount: 3 }],
  submittedAt: '2026-11-22T12:00:00',
};

// the teacher's first subject has nothing waiting, the second has Ana's application (#527)
function stubBackend(conflict = false) {
  const fetchApi = vi.fn(async (url: string, options?: RequestInit) => {
    switch (url) {
      case '/api/academic-years/':
        return Response.json([{ startYear: 2026 }, { startYear: 2025 }]);
      case '/api/subject-editions/':
        return Response.json([
          { academicYear: 2026, subject: { id: 10, name: 'Databases', code: 'DB' } },
          { academicYear: 2026, subject: { id: 20, name: 'Algorithms', code: 'ALG' } },
          { academicYear: 2025, subject: { id: 30, name: 'Old subject', code: 'OLD' } },
        ]);
      case '/api/tutor-applications/?subjectId=10':
        return Response.json([]);
      case '/api/tutor-applications/?subjectId=20':
        return Response.json([applicant]);
      case '/api/tutor-applications/31/approve':
      case '/api/tutor-applications/31/reject':
        if (options?.method === 'POST') {
          return conflict
            ? Response.json({ code: 'APPLICATION_ALREADY_DECIDED' }, { status: 409 })
            : Response.json({ id: 31 });
        }
    }
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchApi);
  return fetchApi;
}

function renderApplications(path = '/tutor-applications', conflict = false, setMenu = vi.fn()) {
  const fetchApi = stubBackend(conflict);
  render(
    <StudyMatchProvider>
      <TutorApplicationsPendingContext.Provider value={{ count: 0, set: setMenu }}>
        <MemoryRouter initialEntries={[path]}>
          <TeacherTutorApplicationsPage />
        </MemoryRouter>
      </TutorApplicationsPendingContext.Provider>
    </StudyMatchProvider>,
  );
  return fetchApi;
}

const subjectLink = '/tutor-applications?subjectId=20';
const options = () => screen.getAllByRole('option').map(option => option.textContent);

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('teacher tutor applications', () => {
  it('opens on every current subject, with how many are pending in each, and approves one', async () => {
    const setMenu = vi.fn();
    const fetchApi = renderApplications('/tutor-applications', false, setMenu);

    const card = await screen.findByRole('article');
    expect(options()).toEqual(['All subjects · 1 pending', 'Databases (DB) · 0 pending', 'Algorithms (ALG) · 1 pending']);
    expect(within(card).getByText('Ana Silva')).toBeTruthy();
    // with every subject showing, the card says which one it's for
    expect(within(card).getByText('Algorithms (ALG)')).toBeTruthy();
    expect(within(card).getByText('19/20')).toBeTruthy();
    expect(within(card).getByText('2')).toBeTruthy();
    expect(within(card).getByText(applicant.motivation)).toBeTruthy();
    expect(within(card).getByRole('img', { name: /Programming I.*4\.5/ })).toBeTruthy();
    await waitFor(() => expect(setMenu).toHaveBeenLastCalledWith(1));
    fireEvent.click(within(card).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('Tutor application approved.')).toBeTruthy();
    expect(await screen.findByText('No pending tutor applications')).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull();
    expect(options()).toEqual(['All subjects · 0 pending', 'Databases (DB) · 0 pending', 'Algorithms (ALG) · 0 pending']);
    expect(setMenu).toHaveBeenLastCalledWith(0);
    expect(fetchApi).toHaveBeenCalledWith('/api/tutor-applications/31/approve', expect.objectContaining({ method: 'POST', body: undefined }));
  });

  it('picks one subject, and only shows its applications', async () => {
    renderApplications();
    await screen.findByRole('article');

    fireEvent.change(screen.getByRole('combobox'), { target: { value: '10' } });
    expect(await screen.findByText('No pending tutor applications')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '20' } });
    const card = await screen.findByRole('article');
    // one subject picked, the card doesn't repeat it
    expect(within(card).queryByText('Algorithms (ALG)')).toBeNull();
  });

  it.each([
    { label: 'with a reason', reason: '  Give a concrete tutoring example.  ', body: JSON.stringify({ reason: 'Give a concrete tutoring example.' }) },
    { label: 'without a reason', reason: '', body: undefined },
  ])('asks for confirmation and rejects $label', async ({ reason, body }) => {
    const fetchApi = renderApplications(subjectLink);
    fireEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = screen.getByRole('dialog', { name: 'Reject tutor application?' });
    expect(fetchApi.mock.calls.some(([url]) => url.endsWith('/reject'))).toBe(false);
    fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: reason } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));

    expect(await screen.findByText('Tutor application rejected.')).toBeTruthy();
    expect(await screen.findByText('No pending tutor applications')).toBeTruthy();
    expect(fetchApi).toHaveBeenCalledWith('/api/tutor-applications/31/reject', expect.objectContaining({ method: 'POST', body }));
  });

  it('removes a stale application and shows the already-decided error', async () => {
    renderApplications(subjectLink, true);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('This application has already been decided.')).toBeTruthy();
    expect(await screen.findByText('No pending tutor applications')).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull();
  });
});

describe('the side menu count', () => {
  it('adds up the applications waiting in every current subject', async () => {
    stubBackend();
    const { result } = renderHook(() => useTutorApplicationsPendingCount(true));
    await waitFor(() => expect(result.current.count).toBe(1));
  });

  it('asks nothing for the roles that decide none', () => {
    const fetchApi = stubBackend();
    expect(renderHook(() => useTutorApplicationsPendingCount(false)).result.current.count).toBe(0);
    expect(fetchApi).not.toHaveBeenCalled();
  });
});
