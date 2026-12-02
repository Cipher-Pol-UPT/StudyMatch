import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { GradeColumn } from '../src/types/grades';
import type { AssignmentGroupsData, GroupData, SavedGroupMemberData } from '../src/types/groups';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'TST', name: 'Test Subject', ects: 6, category: { id: 1, name: 'Test Category' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Test Teacher' }], classSections: ['T1'] };
const project: GradeColumn = { id: 1, name: 'Test Project', type: 'PROJECT', weight: 60, groupWork: true };
const member = (number: number, name: string, changes: Partial<SavedGroupMemberData> = {}): SavedGroupMemberData =>
  ({ number, name, classSection: 'T1', attendanceApplicable: true, blocked: false, ...changes });
const group = (id: number, number: number, members: SavedGroupMemberData[], status: GroupData['status']): GroupData =>
  ({ id, number, status, size: members.length, sharedLanguages: ['ENGLISH'], members });
const ana = member(50001, 'Test Ana');
const rui = member(50002, 'Test Rui');
const eva = member(50003, 'Test Eva');
const leo = member(50004, 'Test Leo');
const published = [group(11, 1, [ana, rui], 'PUBLISHED'), group(12, 2, [eva, leo], 'PUBLISHED')];
const draft = [group(21, 1, [ana, eva], 'DRAFT'), group(22, 2, [rui, leo], 'DRAFT')];
const reply = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });
const GROUPS = '/api/subject-editions/7/assignments/1/groups';

// the page asks for the assignment and its saved groups; discarding a draft is the only other call here
function backend(saved: AssignmentGroupsData) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const path = new URL(String(input), 'https://test.invalid').pathname;
    const method = init?.method ?? 'GET';
    if (path === '/api/subject-editions/') return reply([edition]);
    if (path === '/api/subject-editions/7/grades') return reply({ assignments: [project], students: [], weightsComplete: true });
    if (path === '/api/chats/unread-count') return reply(0);
    // the side menu's waiting tutor applications, none here
    if (path === '/api/academic-years/') return reply([]);
    calls.push(`${method} ${path}`);
    if (method === 'GET' && path === GROUPS) return reply(saved);
    if (method === 'DELETE' && path === `${GROUPS}/draft`) return reply(null, 204);
    throw new Error(`Unexpected request: ${method} ${path}`);
  }));
  return calls;
}

function open() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/subject-editions/7/assignments/1/groups']}><TeacherArea currentUser={{ number: 9, name: 'Test Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

const card = (name: string) => screen.getByText(name).closest('.sm-card') as HTMLElement;
const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement;

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('view an assignment\'s groups (teacher)', () => {
  it('opens with the published groups, their members and status', async () => {
    const calls = backend({ draft: [], published });
    open();

    expect(await screen.findByText('Group 1', {}, { timeout: 3000 })).toBeTruthy();
    expect(within(card('Group 1')).getByText('Test Rui')).toBeTruthy();
    expect(within(card('Group 2')).getByText('Test Leo')).toBeTruthy();
    expect(screen.getAllByText('Published')).toHaveLength(2);
    expect(screen.getByText('2 groups, 4 students.')).toBeTruthy();
    expect(screen.getAllByText('Shares English.')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confirm and publish' })).toBeNull();
    expect(calls).toEqual([`GET ${GROUPS}`]);
  });

  it('shows the draft over the published groups, and discarding it brings them back', async () => {
    backend({ draft, published });
    open();

    expect(await screen.findByText('Students still see the published groups until you confirm this draft.', {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.getAllByText('Draft')).toHaveLength(2);
    expect(within(card('Group 1')).getByText('Test Eva')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));

    expect(await screen.findByText('Draft discarded.')).toBeTruthy();
    expect(screen.getAllByText('Published')).toHaveLength(2);
    expect(within(card('Group 1')).getByText('Test Rui')).toBeTruthy();
    expect(screen.queryByText(/until you confirm this draft/)).toBeNull();
  });

  it('offers to generate when there are no groups yet', async () => {
    backend({ draft: [], published: [] });
    open();

    expect(await screen.findByRole('button', { name: 'Generate groups' }, { timeout: 3000 })).toBeTruthy();
    expect(screen.getByText('The algorithm proposes a draft you can check before students see it.')).toBeTruthy();
    expect(screen.queryByText('Group 1')).toBeNull();
  });

  it('marks a Special Statute student as attendance not applicable, never with the statute type', async () => {
    const statute = member(50005, 'Test Zoe', { attendanceApplicable: false });
    backend({ draft: [], published: [group(11, 1, [ana, statute], 'PUBLISHED')] });
    open();

    await screen.findByText('Test Zoe', {}, { timeout: 3000 });
    expect(within(row('Test Zoe')).getByText('Attendance not applicable')).toBeTruthy();
    expect(within(row('Test Ana')).queryByText('Attendance not applicable')).toBeNull();
    expect(screen.queryByText(/statute/i)).toBeNull();
  });

  it('marks a blocked member', async () => {
    backend({ draft: [], published: [group(11, 1, [ana, member(50006, 'Test Max', { blocked: true })], 'PUBLISHED')] });
    open();

    await screen.findByText('Test Max', {}, { timeout: 3000 });
    expect(within(row('Test Max')).getByText('Blocked')).toBeTruthy();
    expect(within(row('Test Ana')).queryByText('Blocked')).toBeNull();
  });
});
