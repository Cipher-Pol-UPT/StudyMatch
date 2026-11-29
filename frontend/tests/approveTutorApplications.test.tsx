import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherTutorApplicationsPage } from '../src/pages/teacher/TeacherTutorApplicationsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';

const applicant = {
  applicationId: 31, studentNumber: 50001, studentName: 'Ana Silva', finalGrade: 19, position: 2,
  motivation: 'I help my classmates with the labs.',
  previousRatings: [{ subject: 'Programming I', averageRating: 4.5, ratingCount: 3 }],
  submittedAt: '2026-11-22T12:00:00',
};

function renderApplications(path = '/tutor-applications', conflict = false) {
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
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[path]}>
        <TeacherTutorApplicationsPage />
      </MemoryRouter>
    </StudyMatchProvider>,
  );
  return fetchApi;
}

const subjectLink = '/tutor-applications?subjectId=20';

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('teacher tutor applications', () => {
  it('lists only current subjects and approves a pending application', async () => {
    const fetchApi = renderApplications();
    await screen.findByText('No pending tutor applications');
    expect(screen.queryByRole('option', { name: /Old subject/ })).toBeNull();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '20' } });

    const card = await screen.findByRole('article');
    expect(within(card).getByText('Ana Silva')).toBeTruthy();
    expect(within(card).getByText('19/20')).toBeTruthy();
    expect(within(card).getByText('2')).toBeTruthy();
    expect(within(card).getByText(applicant.motivation)).toBeTruthy();
    expect(within(card).getByRole('img', { name: /Programming I.*4\.5/ })).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('Tutor application approved.')).toBeTruthy();
    expect(await screen.findByText('No pending tutor applications')).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull();
    expect(fetchApi).toHaveBeenCalledWith('/api/tutor-applications/31/approve', expect.objectContaining({ method: 'POST', body: undefined }));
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
