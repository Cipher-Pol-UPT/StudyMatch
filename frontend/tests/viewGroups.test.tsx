import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AssignmentData } from '../src/types/assignments';
import type { GradeColumn } from '../src/types/grades';
import type { AssignmentGroupsData, GroupData, GroupSummaryData, SavedGroupMemberData } from '../src/types/groups';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'TST', name: 'Test Subject', ects: 6, category: { id: 1, name: 'Test Category' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Test Teacher' }], classSections: ['T1'] };
const project: GradeColumn = { id: 1, name: 'Test Project', type: 'PROJECT', weight: 60, groupWork: true, inUse: false };
const member = (number: number, name: string, changes: Partial<SavedGroupMemberData> = {}): SavedGroupMemberData =>
  ({ number, name, classSection: 'T1', attendanceApplicable: true, blocked: false, ...changes });
const nothing: GroupSummaryData = { level: null, attendance: null, personality: null };
const group = (id: number, number: number, members: SavedGroupMemberData[], status: GroupData['status'], changes: Partial<GroupData> = {}): GroupData =>
  ({ id, number, status, size: members.length, sharedLanguages: ['ENGLISH'], members, summary: nothing, ...changes });
const flags = { lowAgreeableness: 0, lowEmotionalStability: 0, lowConscientiousness: 0, highConscientiousness: 0, extraverts: 0 };
// groups of two, the rule publishing checks the draft against (#526)
const assignment: AssignmentData = { id: 1, name: 'Test Project', type: 'PROJECT', date: '2026-12-10', weight: 60, grouping: { minSize: 2, optimalSize: 2, maxSize: 2, sameClass: true, separations: [] } };
const ana = member(50001, 'Test Ana');
const rui = member(50002, 'Test Rui');
const eva = member(50003, 'Test Eva');
const leo = member(50004, 'Test Leo');
const published = [group(11, 1, [ana, rui], 'PUBLISHED'), group(12, 2, [eva, leo], 'PUBLISHED')];
const draft = [group(21, 1, [ana, eva], 'DRAFT'), group(22, 2, [rui, leo], 'DRAFT')];
const reply = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });
const GROUPS = '/api/subject-editions/7/assignments/1/groups';

// the page asks for the assignment and its saved groups; discarding a draft, checking it before publishing and opening
// Edit groups are the only other calls here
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
    if (method === 'GET' && path === '/api/subject-editions/7/assignments/1') return reply(assignment);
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

    // discarding looks destructive (#526)
    expect(screen.getByRole('button', { name: 'Discard draft' }).classList.contains('sm-btn--danger')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }));

    expect(await screen.findByText('Draft discarded.')).toBeTruthy();
    expect(screen.getAllByText('Published')).toHaveLength(2);
    expect(within(card('Group 1')).getByText('Test Rui')).toBeTruthy();
    expect(screen.queryByText(/until you confirm this draft/)).toBeNull();
  });

  it('lists every group with a warning before publishing a saved draft', async () => {
    const zoe = member(50005, 'Test Zoe', { classSection: 'T2' });
    const calls = backend({ draft: [group(21, 1, [ana, eva, rui], 'DRAFT'), group(22, 2, [leo, zoe], 'DRAFT'), group(23, 3, [member(50006, 'Test Max'), member(50007, 'Test Ivo')], 'DRAFT')], published: [] });
    open();

    fireEvent.click(await screen.findByRole('button', { name: 'Confirm and publish' }, { timeout: 3000 }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('3 groups, 7 students. Every student is told and each group gets its chat.')).toBeTruthy();
    expect(within(dialog).getByText('2 groups have warnings')).toBeTruthy();
    expect(within(dialog).getByText('Group 1: Bigger than the maximum of 2.')).toBeTruthy();
    expect(within(dialog).getByText(/^Group 2: Mixes classes T1, T2/)).toBeTruthy();
    expect(within(dialog).queryByText(/^Group 3/)).toBeNull();
    expect(calls).toEqual([`GET ${GROUPS}`, 'GET /api/subject-editions/7/assignments/1']);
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

  it('says what made each group in one line (#540)', async () => {
    const summary: GroupSummaryData = { level: { lowest: 11.2, highest: 15.8 }, attendance: { lowest: 78.4, highest: 95 }, personality: { ...flags, extraverts: 1, lowAgreeableness: 2 } };
    backend({ draft: [], published: [group(11, 1, [ana, rui], 'PUBLISHED', { summary }), group(12, 2, [eva, leo], 'PUBLISHED')] });
    open();

    expect(await screen.findByText('Grades 11–16 · attendance 78–95% · 2 low in agreeableness · 1 extravert', {}, { timeout: 3000 })).toBeTruthy();
    // a summary with nothing in it has no line
    expect(within(card('Group 2')).queryByText(/Grades|attendance/)).toBeNull();
  });

  it('leaves out the parts of the summary that are empty', async () => {
    const summary: GroupSummaryData = { level: { lowest: 13.6, highest: 14.2 }, attendance: null, personality: flags };
    backend({ draft: [], published: [group(11, 1, [ana, rui], 'PUBLISHED', { summary })] });
    open();

    expect(await screen.findByText('Grades 14', {}, { timeout: 3000 })).toBeTruthy();
  });

  it('starts the line with a capital when there are no grades', async () => {
    const summary: GroupSummaryData = { level: null, attendance: { lowest: 95, highest: 100 }, personality: { ...flags, lowAgreeableness: 1 } };
    backend({ draft: [], published: [group(11, 1, [ana, rui], 'PUBLISHED', { summary })] });
    open();

    expect(await screen.findByText('Attendance 95–100% · 1 low in agreeableness', {}, { timeout: 3000 })).toBeTruthy();
    await i18n.changeLanguage('pt');
    expect(await screen.findByText('Assiduidade 95–100% · 1 pouco amável')).toBeTruthy();
  });

  it('opens Edit groups from the no-common-language warning', async () => {
    const calls = backend({ draft: [], published: [group(11, 1, [ana, rui], 'PUBLISHED', { sharedLanguages: [] }), group(12, 2, [eva, leo], 'PUBLISHED')] });
    open();

    await screen.findByText('These students have no language in common.', {}, { timeout: 3000 });
    // the card's own button, next to the warning; the page's one is in the header
    expect(within(card('Group 2')).queryByRole('button', { name: 'Edit groups' })).toBeNull();
    fireEvent.click(within(card('Group 1')).getByRole('button', { name: 'Edit groups' }));

    expect(await screen.findByRole('button', { name: 'Save groups' })).toBeTruthy();
    expect(calls).toContain('GET /api/subject-editions/7/assignments/1');
  });
});
