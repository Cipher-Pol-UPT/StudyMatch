import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherTutorApplicationsPage } from '../src/pages/teacher/TeacherTutorApplicationsPage';
import { TutorApplicationsPendingContext, useTutorApplicationsPendingCount } from '../src/pages/teacher/tutorApplicationsPending';
import { StudyMatchProvider } from '../src/studymatch-ui';

const applicant = {
  applicationId: 31, subjectId: 20, studentNumber: 50001, studentName: 'Ana Silva', finalGrade: 19, position: 2,
  editionSize: 40, motivation: 'I help my classmates with the labs.',
  previousRatings: [{ subject: 'Programming I', averageRating: 4.5, ratingCount: 3 }],
  submittedAt: '2026-11-22T12:00:00',
};

const decided = { decidedBy: 'Test Teacher', rejectionReason: null };
const approvedRui = {
  ...applicant, ...decided, applicationId: 32, studentNumber: 50002, studentName: 'Rui Costa', status: 'APPROVED', decidedAt: '2026-11-20T10:00:00',
};
const rejectedEva = {
  ...applicant, ...decided, applicationId: 33, studentNumber: 50003, studentName: 'Eva Lopes', status: 'REJECTED', decidedAt: '2026-11-25T10:00:00',
  rejectionReason: 'Give a concrete tutoring example.',
};
const correctedRui = {
  ...approvedRui, applicationId: 34, subjectId: 10, decidedAt: '2026-11-01T10:00:00', finalGrade: null, position: null, editionSize: null,
};
const olderLeo = {
  ...approvedRui, applicationId: 35, studentNumber: 50004, studentName: 'Leo Dias', decidedAt: '2026-10-01T10:00:00',
};

// the decided ones come in pages of 20 (#659)
const page = (content: object[], number = 0, totalPages = 1) =>
  Response.json({ content, page: number, size: 20, totalElements: content.length, totalPages });

// the teacher's first subject has nothing waiting, the second has Ana's application (#527). Algorithms also has Rui
// approved and Eva rejected, Databases Rui approved again (#666), whose grade was corrected to a fail since (#659).
// All subjects together have a second page with Leo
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
        return Response.json([{ ...applicant, status: 'PENDING', decidedAt: null, decidedBy: null, rejectionReason: null }]);
      case '/api/tutor-applications/decided?page=0':
        return page([rejectedEva, approvedRui, correctedRui], 0, 2);
      case '/api/tutor-applications/decided?page=1':
        return page([olderLeo], 1, 2);
      case '/api/tutor-applications/decided?page=0&subjectId=10':
        return page([correctedRui]);
      case '/api/tutor-applications/decided?page=0&subjectId=20':
        return page([rejectedEva, approvedRui]);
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

// the browser's Back button, for the tests that go through the history
function Back() {
  const navigate = useNavigate();
  return <button type="button" onClick={() => navigate(-1)}>Back</button>;
}

function renderApplications(path = '/tutor-applications', conflict = false, setMenu = vi.fn(), back = false) {
  const fetchApi = stubBackend(conflict);
  render(
    <StudyMatchProvider>
      <TutorApplicationsPendingContext.Provider value={{ count: 0, set: setMenu }}>
        <MemoryRouter initialEntries={[path]}>
          {back && <Back />}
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
    // the position out of how many were ranked, like Become a tutor (#700)
    expect(within(card).getByText('2 of 40')).toBeTruthy();
    expect(within(card).getByText(applicant.motivation)).toBeTruthy();
    expect(within(card).getByRole('img', { name: /Programming I.*4\.5/ })).toBeTruthy();
    await waitFor(() => expect(setMenu).toHaveBeenLastCalledWith(1));
    fireEvent.click(within(card).getByRole('button', { name: 'Approve' }));
    const dialog = screen.getByRole('dialog', { name: 'Approve tutor application?' });
    expect(within(dialog).getByText('Ana Silva becomes a tutor of Algorithms (ALG) and can create StudyRooms for it straight away.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));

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
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('This application has already been decided.')).toBeTruthy();
    expect(await screen.findByText('No pending tutor applications')).toBeTruthy();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('Approve asks first, and Cancel leaves the application pending (#666)', async () => {
    const fetchApi = renderApplications(subjectLink);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    const dialog = screen.getByRole('dialog', { name: 'Approve tutor application?' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('article')).toBeTruthy();
    expect(fetchApi.mock.calls.some(([url]) => url.endsWith('/approve'))).toBe(false);
  });

  it('Decided shows the approved and rejected ones, newest first, with who, when and the reason (#666)', async () => {
    renderApplications();
    await screen.findByRole('article');

    fireEvent.click(screen.getByRole('tab', { name: 'Decided' }));

    const cards = await screen.findAllByRole('article');
    expect(cards.map(card => within(card).getByRole('heading', { level: 2 }).textContent)).toEqual(['Eva Lopes', 'Rui Costa', 'Rui Costa']);
    expect(within(cards[0]).getByText('Rejected')).toBeTruthy();
    expect(within(cards[0]).getByText('Give a concrete tutoring example.')).toBeTruthy();
    expect(within(cards[0]).getByText(/^Decided by Test Teacher on .*2026/)).toBeTruthy();
    expect(within(cards[0]).getByText('2 of 40')).toBeTruthy();
    expect(within(cards[1]).getByText('Approved')).toBeTruthy();
    expect(within(cards[1]).queryByText('Reason:')).toBeNull();
    // with every subject showing, each says which one; and nothing can be decided again
    expect(within(cards[2]).getByText('Databases (DB)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('Decided follows the subject picked (#666)', async () => {
    renderApplications(subjectLink);
    await screen.findByRole('article');

    fireEvent.click(screen.getByRole('tab', { name: 'Decided' }));

    const cards = await screen.findAllByRole('article');
    expect(cards.map(card => within(card).getByRole('heading', { level: 2 }).textContent)).toEqual(['Eva Lopes', 'Rui Costa']);
  });

  it('Decided comes a page at a time, and picking a subject starts again from its first page (#659)', async () => {
    const fetchApi = renderApplications();
    await screen.findByRole('article');
    fireEvent.click(screen.getByRole('tab', { name: 'Decided' }));
    await screen.findByText('Eva Lopes');

    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));

    expect(await screen.findByText('Leo Dias')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(fetchApi).toHaveBeenCalledWith('/api/tutor-applications/decided?page=1', expect.anything());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '20' } });
    expect(await screen.findByText('Eva Lopes')).toBeTruthy();
    expect(fetchApi).toHaveBeenCalledWith('/api/tutor-applications/decided?page=0&subjectId=20', expect.anything());
    // one page only, so no page buttons
    expect(screen.queryByRole('button', { name: 'Page 2' })).toBeNull();
  });

  it('going Back to a subject opens its first page, not the page the other one was on (#666)', async () => {
    const fetchApi = renderApplications(subjectLink, false, vi.fn(), true);
    fireEvent.click(await screen.findByRole('tab', { name: 'Decided' }));
    await screen.findByText('Eva Lopes');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Page 2' }));
    await screen.findByText('Leo Dias');

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    expect(await screen.findByText('Eva Lopes')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(fetchApi).not.toHaveBeenCalledWith('/api/tutor-applications/decided?page=1&subjectId=20', expect.anything());
  });

  it('a decided applicant whose grade was corrected to a fail shows a dash for the grade and position (#659)', async () => {
    renderApplications('/tutor-applications?subjectId=10');
    fireEvent.click(await screen.findByRole('tab', { name: 'Decided' }));

    const card = await screen.findByRole('article');
    expect(within(card).getAllByText('—')).toHaveLength(2);
    expect(within(card).queryByText(/\/20$/)).toBeNull();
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
