import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffArea } from '../src/pages/staff/StaffArea';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { EditionStudentData, StudentRecordData, StudentSummaryData, SubjectEditionData } from '../src/types/studentDirectory';
import type { StudentProfileData } from '../src/types/studentProfile';

const ana: StudentSummaryData = { number: 50001, name: 'Ana Silva', degree: 'Informatics', curricularYear: 2, attendance: 50, averageGrade: 0, personalityProfile: { openness: 0.4, conscientiousness: 0.7, extraversion: 0.8, agreeableness: 0.6, neuroticism: 0.3 }, accountStatus: 'ACTIVE' };
const rui: StudentSummaryData = { ...ana, number: 50002, name: 'Rui Costa', curricularYear: 1, attendance: null, averageGrade: null, personalityProfile: null, accountStatus: 'BLOCKED' };
const profile: StudentProfileData = { number: ana.number, name: ana.name, banner: null, pfp: null, aboutMe: 'Learning together.', skills: [], interests: [], languages: ['PORTUGUESE'], tutorBadges: [], achievements: [], privateProfile: { institutionalEmail: 'ana@school.pt', degree: 'Informatics', curricularYear: 2, personalityProfile: ana.personalityProfile, attendance: 99, hasAcademicHistory: true } };
const record: StudentRecordData = { profile: { ...profile, privateProfile: { ...profile.privateProfile!, attendance: null } }, personalEmail: 'ana.personal@example.com', accountStatus: 'ACTIVE', statuteType: 'WORKING_STUDENT', statuteEndDate: '2030-09-01', averageGrade: 14, categoryLevels: [{ categoryId: 1, category: 'Programming', level: 14 }], enrolments: [{ subjectCode: 'CS101', subjectName: 'Programming', ects: 6, academicYear: 2026, classSection: 'T1', status: 'PASSED', finalGrade: 14 }] };
const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'CS101', name: 'Programming', ects: 6, category: { id: 1, name: 'Software' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Teacher' }], classSections: ['T1', 'T2'] };
const enrolled: EditionStudentData[] = [
  { number: ana.number, name: ana.name, classSection: 'T1', personalityProfile: ana.personalityProfile, categoryLevel: 14, attendance: 50, specialStatute: false },
  { number: rui.number, name: rui.name, classSection: 'T2', personalityProfile: null, categoryLevel: null, attendance: null, specialStatute: false },
];
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Override = (url: URL) => Response | undefined | Promise<Response | undefined>;

function backend(override?: Override) {
  const fetchMock = vi.fn<typeof fetch>(async input => {
    const url = new URL(String(input), 'https://test.invalid');
    const custom = await override?.(url);
    if (custom) return custom;
    if (url.pathname === '/api/degrees/') return reply([{ id: 5, name: 'Informatics', curricularYears: 3 }]);
    if (url.pathname === '/api/subject-editions/') return reply([edition]);
    if (url.pathname === '/api/students/') {
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const rows = [ana, rui].filter(row => (!search || row.name.toLowerCase().includes(search) || String(row.number) === search)
        && (!url.searchParams.get('status') || row.accountStatus === url.searchParams.get('status')));
      return reply({ content: rows, page: Number(url.searchParams.get('page') ?? 0), size: 20, totalElements: rows.length, totalPages: rows.length ? 1 : 0 });
    }
    if (url.pathname === '/api/students/50001') return reply(record);
    if (url.pathname === '/api/students/50001/profile') return reply(profile);
    // the grade sheet the teacher's view of a student shows their grades from (#670)
    if (url.pathname === '/api/subject-editions/7/grades') return reply({
      weightsComplete: false,
      assignments: [{ id: 21, name: 'Test exam', type: 'EXAM', weight: 60, groupWork: false, inUse: true }],
      students: [{ number: ana.number, name: ana.name, classSection: 'T1', grades: { 21: 13 }, finalGrade: null, status: 'IN_PROGRESS' }],
    });
    if (url.pathname === '/api/subject-editions/7/students') {
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      return reply(enrolled.filter(row => (!search || row.name.toLowerCase().includes(search) || String(row.number) === search)
        && (!url.searchParams.get('classSection') || row.classSection === url.searchParams.get('classSection'))));
    }
    throw new Error(`Unexpected request: ${url.pathname}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function open(path = '/students', role: 'STAFF' | 'TEACHER' = 'STAFF') {
  const Area = role === 'STAFF' ? StaffArea : TeacherArea;
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><Area currentUser={{ number: 9, name: 'Test User', institutionalEmail: 'test@school.pt', role, mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('staff student directory', () => {
  it('loads real rows with all the requested evidence and preserves zero grades', async () => {
    const fetchMock = backend();
    open();
    const name = await screen.findByRole('link', { name: 'Ana Silva' });
    const row = within(name.closest('tr')!);
    for (const value of ['50001', 'Informatics', '2', '50%', '0 / 20', 'Extraversion', '80%', 'Neuroticism', '30%']) expect(row.getByText(value)).toBeTruthy();
    expect(row.getByText(i18n.t('accountStatuses.ACTIVE'))).toBeTruthy();
    expect(screen.getByText('No grades yet')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/students/?page=0', expect.objectContaining({ credentials: 'include', method: 'GET' }));
  });

  it('shows the personality profile as one bar per trait, each value in the hover and as text', async () => {
    backend();
    open();
    const row = (await screen.findByRole('link', { name: 'Ana Silva' })).closest('tr')!;
    const summary = row.querySelector('.student-personality')!;
    expect(summary.getAttribute('title')).toBe('Openness 40%\nConscientiousness 70%\nExtraversion 80%\nAgreeableness 60%\nNeuroticism 30%');
    const bars = [...summary.querySelectorAll<HTMLElement>('.student-personality__track > i')];
    expect(bars.map(bar => bar.style.height)).toEqual(['40%', '70%', '80%', '60%', '30%']);
    expect(within(row).getByText('Conscientiousness').closest('dl')!.className).toBe('sm-visually-hidden');
    const empty = (await screen.findByRole('link', { name: 'Rui Costa' })).closest('tr')!;
    expect(within(empty).getByText('Not taken yet')).toBeTruthy();
    expect(empty.querySelector('.student-personality__track')).toBeNull();
  });

  it('gives each trait its own initial under its bar, in Portuguese too', async () => {
    backend();
    open();
    const initials = async () => [...(await screen.findByRole('link', { name: 'Ana Silva' })).closest('tr')!
      .querySelectorAll('.student-personality__bar > b')].map(initial => initial.textContent);
    expect(await initials()).toEqual(['O', 'C', 'E', 'A', 'N']);

    cleanup();
    await i18n.changeLanguage('pt');
    open();
    expect(await initials()).toEqual(['Ab', 'C', 'E', 'Am', 'N']);
  });

  it('sends combined filters to the backend, resets the page and offers clearing on no matches', async () => {
    const fetchMock = backend();
    open('/students?page=1');
    await screen.findByRole('link', { name: 'Ana Silva' });
    fireEvent.change(screen.getByLabelText('Search by name or number'), { target: { value: 'Ana & Rui' } });
    fireEvent.change(screen.getByLabelText('Degree'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Curricular year'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Account status'), { target: { value: 'BLOCKED' } });
    await screen.findByText('No students match these filters');
    const url = new URL(String(fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/students/?')).at(-1)![0]), 'https://test.invalid');
    expect(Object.fromEntries(url.searchParams)).toEqual({ search: 'Ana & Rui', degreeId: '5', curricularYear: '2', status: 'BLOCKED', page: '0' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
    expect(await screen.findByRole('link', { name: 'Ana Silva' })).toBeTruthy();
  });

  it('paginates without losing the degree filter', async () => {
    const fetchMock = backend(url => {
      if (url.pathname !== '/api/students/') return;
      const page = Number(url.searchParams.get('page') ?? 0);
      const content = page === 1 ? [rui] : [ana, ...Array.from({ length: 19 }, (_, i) => ({ ...rui, number: 60000 + i, name: `Classmate ${i}` }))];
      return reply({ content, page, size: 20, totalElements: 21, totalPages: 2 });
    });
    open('/students?degreeId=5');
    await screen.findByRole('link', { name: 'Ana Silva' });
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    await screen.findByRole('link', { name: 'Rui Costa' });
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('degreeId=5&page=1'))).toBe(true);
    expect((screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(await screen.findByRole('link', { name: 'Ana Silva' })).toBeTruthy();
  });

  it('opens the staff-only full record and preserves filters on return', async () => {
    backend();
    open('/students?degreeId=5&search=Ana');
    fireEvent.click(await screen.findByRole('link', { name: 'Ana Silva' }));
    expect(await screen.findByText('ana.personal@example.com')).toBeTruthy();
    expect(screen.getByText(i18n.t('statutes.WORKING_STUDENT'))).toBeTruthy();
    expect(screen.getByText('Sep 1, 2030')).toBeTruthy();
    expect(screen.getByText('CS101 · Programming')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit profile' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Workspace breadcrumb' })).toBeNull();
    const trail = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(trail.getByText('Ana Silva').getAttribute('aria-current')).toBe('page');
    const back = new URL(trail.getByRole('link', { name: 'Students' }).getAttribute('href')!, 'https://test.invalid');
    expect(back.searchParams.get('degreeId')).toBe('5');
    expect(back.searchParams.get('search')).toBe('Ana');
  });

  it('shows the unfiltered empty state and recovers from a server error', async () => {
    let fail = true;
    backend(url => url.pathname === '/api/students/' ? fail ? reply({}, 500) : reply({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }) : undefined);
    open();
    await screen.findByText('Something went wrong. Please try again.');
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No students registered')).toBeTruthy();
    expect(screen.queryByText('No students match these filters')).toBeNull();
  });

  it('does not replace new filter results with an older request that finishes late', async () => {
    let release: (response: Response) => void = () => undefined;
    let oldRequest = true;
    backend(url => {
      if (url.pathname === '/api/students/' && oldRequest) {
        oldRequest = false;
        return new Promise<Response>(resolve => { release = resolve; });
      }
    });
    open();
    await screen.findByRole('option', { name: 'Informatics' });
    fireEvent.change(screen.getByLabelText('Search by name or number'), { target: { value: 'Rui' } });
    await screen.findByRole('link', { name: 'Rui Costa' });
    await act(async () => release(reply({ content: [ana], page: 0, size: 20, totalElements: 1, totalPages: 1 })));
    expect(screen.queryByRole('link', { name: 'Ana Silva' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Rui Costa' })).toBeTruthy();
  });
});

describe('teacher student directory', () => {
  it("groups the teacher's subjects by academic year, the newest first (#672)", async () => {
    const older = { ...edition, id: 5, academicYear: 2025 };
    const other = { ...edition, id: 8, subject: { ...edition.subject, id: 4, code: 'CS102', name: 'Algorithms' } };
    backend(url => url.pathname === '/api/subject-editions/' ? reply([older, edition, other]) : undefined);
    open('/students', 'TEACHER');

    const years = await screen.findAllByRole('region', { name: /^\d{4}\/\d{4}$/ });
    expect(years.map(year => within(year).getByRole('heading', { level: 2 }).textContent)).toEqual(['2026/2027', '2025/2026']);
    expect(within(years[0]).getAllByRole('heading', { level: 3 }).map(heading => heading.textContent)).toEqual(['Algorithms', 'Programming']);
    expect(within(years[1]).getByRole('link', { name: /Programming/ }).getAttribute('href')).toBe('/subject-editions/5/students');
  });

  it("pages a subject's students 20 at a time, and a filter goes back to the first page (#672)", async () => {
    const many: EditionStudentData[] = Array.from({ length: 25 }, (_, index) => ({
      ...enrolled[0], number: 51000 + index, name: `Student ${String(index + 1).padStart(2, '0')}`, classSection: 'T1',
    }));
    backend(url => url.pathname === '/api/subject-editions/7/students'
      ? reply(url.searchParams.get('classSection') === 'T2' ? many.slice(0, 3) : many) : undefined);
    open('/subject-editions/7/students', 'TEACHER');

    const names = () => screen.getAllByRole('link', { name: /^Student \d+$/ }).map(link => link.textContent);
    await screen.findByRole('link', { name: 'Student 01' });
    expect(names()).toHaveLength(20);
    expect(screen.getByText('Students: 25')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Next/ }));

    await waitFor(() => expect(names()).toEqual(['Student 21', 'Student 22', 'Student 23', 'Student 24', 'Student 25']));
    // a student opened from here comes back to this page
    expect(screen.getByRole('link', { name: 'Student 21' }).getAttribute('href')).toContain('page=1');
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'T2' } });

    await waitFor(() => expect(names()).toEqual(['Student 01', 'Student 02', 'Student 03']));
    expect(screen.queryByText('Students: 3')).toBeNull();
  });

  it('opens students from a taught subject and filters by name and class', async () => {
    const fetchMock = backend();
    open('/students', 'TEACHER');
    fireEvent.click(await screen.findByRole('link', { name: /Programming/ }));
    await screen.findByRole('link', { name: 'Ana Silva' });
    fireEvent.change(screen.getByLabelText('Search by name or number'), { target: { value: 'Rui' } });
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'T2' } });
    expect(await screen.findByRole('link', { name: 'Rui Costa' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Ana Silva' })).toBeNull());
    // the class applies at once and the search once typing stops, so their order in the address varies
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => {
      const asked = new URL(String(url), 'https://test.invalid');
      return asked.pathname === '/api/subject-editions/7/students' && asked.searchParams.get('classSection') === 'T2' && asked.searchParams.get('search') === 'Rui';
    })).toBe(true));
    expect(fetchMock.mock.calls.some(([url]) => String(url).startsWith('/api/students/?'))).toBe(false);
  });

  it("a subject's list says Not applicable for a statute and No lessons yet otherwise, never both (#672)", async () => {
    const eva: EditionStudentData = { ...enrolled[1], number: 50003, name: 'Eva Lopes', specialStatute: true };
    backend(url => url.pathname === '/api/subject-editions/7/students' ? reply([...enrolled, eva]) : undefined);
    open('/subject-editions/7/students', 'TEACHER');

    const row = async (name: string) => (await screen.findByRole('link', { name })).closest('tr') as HTMLElement;
    expect(within(await row('Rui Costa')).getByText('No lessons yet')).toBeTruthy();
    expect(within(await row('Eva Lopes')).getByText('Not applicable')).toBeTruthy();
    expect(screen.queryByText(i18n.t('directory.noAttendance'))).toBeNull();
  });

  it('shows a read-only profile with attendance from this subject and no staff-only request', async () => {
    const fetchMock = backend();
    open('/subject-editions/7/students', 'TEACHER');
    fireEvent.click(await screen.findByRole('link', { name: 'Ana Silva' }));
    expect(await screen.findByRole('heading', { name: 'Ana Silva' })).toBeTruthy();
    expect(screen.getAllByText('50%')).toHaveLength(2);
    expect(screen.getByText('13')).toBeTruthy();
    expect(screen.queryByText('99%')).toBeNull();
    expect(screen.queryByText('ana.personal@example.com')).toBeNull();
    expect(screen.queryByText(i18n.t('statutes.WORKING_STUDENT'))).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit profile' })).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/students/50001/profile', expect.objectContaining({ method: 'GET' }));
    expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/students/50001')).toBe(false);
  });

  it('shows one trail from the subject to the student and back with the filters', async () => {
    backend();
    open('/subject-editions/7/students?classSection=T1', 'TEACHER');
    fireEvent.click(await screen.findByRole('link', { name: 'Ana Silva' }));
    await screen.findByRole('heading', { name: 'Ana Silva' });
    expect(screen.queryByRole('navigation', { name: 'Workspace breadcrumb' })).toBeNull();
    const trails = screen.getAllByRole('navigation', { name: 'Breadcrumb' });
    expect(trails).toHaveLength(1);
    // it ends on the student's name, not the number in the address (#672)
    expect((await within(trails[0]).findByText('Ana Silva')).getAttribute('aria-current')).toBe('page');
    expect(within(trails[0]).queryByText('50001')).toBeNull();
    const subject = new URL(within(trails[0]).getByRole('link', { name: 'Programming' }).getAttribute('href')!, 'https://test.invalid');
    expect(subject.pathname).toBe('/subject-editions/7/students');
    expect(subject.searchParams.get('classSection')).toBe('T1');
  });

  it('rechecks enrolment before loading a profile on a direct link', async () => {
    const fetchMock = backend(url => url.pathname === '/api/subject-editions/7/students' ? reply([]) : undefined);
    open('/subject-editions/7/students/50001', 'TEACHER');
    expect(await screen.findByText(i18n.t('errors.NOT_FOUND'))).toBeTruthy();
    expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/students/50001/profile')).toBe(false);
  });

  it('does not request students of an edition outside the teacher list', async () => {
    const fetchMock = backend();
    open('/subject-editions/999/students', 'TEACHER');
    expect(await screen.findByText(i18n.t('errors.NOT_FOUND'))).toBeTruthy();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/999/students'))).toBe(false);
  });

  it('distinguishes no enrolments from no matches and clears the filters', async () => {
    backend(url => url.pathname === '/api/subject-editions/7/students' ? reply([]) : undefined);
    open('/subject-editions/7/students', 'TEACHER');
    expect(await screen.findByText('No students enrolled')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search by name or number'), { target: { value: 'Nobody' } });
    expect(await screen.findByText('No students match these filters')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
    expect(await screen.findByText('No students enrolled')).toBeTruthy();
  });

  it('shows an empty state when no subject editions are assigned', async () => {
    backend(url => url.pathname === '/api/subject-editions/' ? reply([]) : undefined);
    open('/students', 'TEACHER');
    expect(await screen.findByText('No subject editions assigned')).toBeTruthy();
  });

  it('shows backend access errors instead of treating them as an empty list', async () => {
    backend(url => url.pathname === '/api/subject-editions/7/students' ? reply({ code: 'ACCESS_DENIED' }, 403) : undefined);
    open('/subject-editions/7/students', 'TEACHER');
    expect(await screen.findByText(i18n.t('errors.ACCESS_DENIED'))).toBeTruthy();
    expect(screen.queryByText('No students enrolled')).toBeNull();
  });
});
