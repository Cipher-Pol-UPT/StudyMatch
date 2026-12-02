import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { addGroup, canSave, moveStudent, removeGroup, startEdit, takeOut, toRequest, warningsOf } from '../src/pages/teacher/groupEdit';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { GroupingData } from '../src/types/assignments';
import type { GradeColumn } from '../src/types/grades';
import type { GroupData, SavedGroupMemberData } from '../src/types/groups';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const member = (number: number, name: string, classSection = 'T1', blocked = false): SavedGroupMemberData =>
  ({ number, name, classSection, attendanceApplicable: true, blocked });
const ana = member(50001, 'Test Ana');
const rui = member(50002, 'Test Rui');
const eva = member(50003, 'Test Eva');
const leo = member(50004, 'Test Leo');
const group = (id: number, number: number, members: SavedGroupMemberData[], status: GroupData['status'] = 'DRAFT'): GroupData =>
  ({ id, number, status, size: members.length, sharedLanguages: ['ENGLISH'], members, summary: { level: null, attendance: null, personality: null } });
const draft = [group(11, 1, [ana, rui]), group(12, 2, [eva, leo])];
const rule: GroupingData = { minSize: 2, optimalSize: 2, maxSize: 3, sameClass: true, separations: [] };

describe('edit groups, the rules', () => {
  it('moving a student takes them out of their group and into the other, forgetting both shared languages', () => {
    // Arrange
    const edit = startEdit(draft);

    // Act
    const moved = moveStudent(edit, ana.number, edit.groups[1].key);

    // Assert
    expect(moved.groups[0].members).toEqual([rui]);
    expect(moved.groups[1].members).toEqual([eva, leo, ana]);
    expect(moved.groups.map(item => item.sharedLanguages)).toEqual([null, null]);
    expect(toRequest(moved)).toEqual([{ id: 11, members: [50002] }, { id: 12, members: [50003, 50004, 50001] }]);
  });

  it('a removed group leaves its students without one, which blocks saving until they have one again', () => {
    // Arrange
    const edit = removeGroup(startEdit(draft), `g11`);

    // Act
    const placed = moveStudent(moveStudent(edit, ana.number, 'g12'), rui.number, 'g12');

    // Assert
    expect(edit.withoutGroup).toEqual([ana, rui]);
    expect(canSave(edit)).toBe(false);
    expect(placed.withoutGroup).toEqual([]);
    expect(canSave(placed)).toBe(true);
  });

  it('an added group is new (id null) and blocks saving while empty', () => {
    // Arrange
    const added = addGroup(startEdit(draft));

    // Act
    const filled = moveStudent(added, leo.number, added.groups[2].key);

    // Assert
    expect(canSave(added)).toBe(false);
    expect(toRequest(filled)).toEqual([{ id: 11, members: [50001, 50002] }, { id: 12, members: [50003] }, { id: null, members: [50004] }]);
  });

  it("a blocked student never moves, only leaves, and a removed group's blocked student just goes", () => {
    // Arrange
    const zoe = member(50005, 'Test Zoe', 'T1', true);
    const edit = startEdit([group(11, 1, [ana, zoe]), group(12, 2, [eva, leo])]);

    // Act
    const tried = moveStudent(edit, zoe.number, 'g12');
    const left = takeOut(edit, zoe.number);
    const removed = removeGroup(edit, 'g11');

    // Assert
    expect(tried).toBe(edit);
    expect(left.groups[0].members).toEqual([ana]);
    expect(removed.withoutGroup).toEqual([ana]);
  });

  it('sizes warn below the minimum and above the maximum, the limits themselves are fine', () => {
    // Arrange
    const sized = (count: number) => ({ key: 'g', id: 1, sharedLanguages: ['ENGLISH' as const],
      members: [ana, rui, eva, leo].slice(0, count) });

    // Act + Assert
    expect(warningsOf(sized(1), rule)).toEqual([{ code: 'TOO_SMALL', size: 1, limit: 2 }]);
    expect(warningsOf(sized(2), rule)).toEqual([]);
    expect(warningsOf(sized(3), rule)).toEqual([]);
    expect(warningsOf(sized(4), rule)).toEqual([{ code: 'TOO_BIG', size: 4, limit: 3 }]);
  });

  it('mixed classes, students to keep apart and no shared language each warn', () => {
    // Arrange
    const mixed = { key: 'g', id: 1, sharedLanguages: [], members: [ana, member(50006, 'Test Ivo', 'T2')] };
    const apart = { ...rule, separations: [{ firstStudent: ana.number, secondStudent: 50006 }] };

    // Act
    const warnings = warningsOf(mixed, apart);

    // Assert
    expect(warnings).toEqual([
      { code: 'MIXED_CLASSES', classes: ['T1', 'T2'] },
      { code: 'KEEP_APART', first: 'Test Ana', second: 'Test Ivo' },
      { code: 'NO_SHARED_LANGUAGE' },
    ]);
    expect(warningsOf(mixed, { ...rule, sameClass: false })).toEqual([{ code: 'NO_SHARED_LANGUAGE' }]);
  });

  it('a pair to keep apart with a blocked student in it does not warn, like on the backend', () => {
    // Arrange
    const zoe = member(50005, 'Test Zoe', 'T1', true);
    const together = { key: 'g', id: 1, sharedLanguages: ['ENGLISH' as const], members: [ana, zoe, rui] };
    const apart = { ...rule, separations: [{ firstStudent: ana.number, secondStudent: zoe.number }, { firstStudent: zoe.number, secondStudent: rui.number }] };

    // Act
    const warnings = warningsOf(together, apart);

    // Assert
    expect(warnings).toEqual([]);
    expect(warningsOf(together, { ...rule, separations: [{ firstStudent: ana.number, secondStudent: rui.number }] }))
      .toEqual([{ code: 'KEEP_APART', first: 'Test Ana', second: 'Test Rui' }]);
  });
});

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'TST', name: 'Test Subject', ects: 6, category: { id: 1, name: 'Test Category' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Test Teacher' }], classSections: ['T1'] };
const project: GradeColumn = { id: 1, name: 'Test Project', type: 'PROJECT', weight: 60, groupWork: true, inUse: false };
const reply = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });
const GROUPS = '/api/subject-editions/7/assignments/1/groups';

// generating gives the preview, Edit loads the saved groups and the rule, PUT answers the test's groups
function backend(saveReply: (body: unknown) => Response) {
  const saves: { path: string; body: unknown }[] = [];
  let loads = 0;
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    const method = init?.method ?? 'GET';
    const path = url.pathname;
    if (path === '/api/subject-editions/') return reply([edition]);
    if (path === '/api/subject-editions/7/grades') return reply({ assignments: [project], students: [], weightsComplete: true });
    if (path === '/api/chats/unread-count') return reply(0);
    if (path === `${GROUPS}/generation`) return reply({ students: 4, groups: 2, optimalSize: 2, searchMillis: 0 });
    if (method === 'POST' && path === GROUPS) return reply(draft, 201);
    if (method === 'POST' && path === `${GROUPS}/publish`) return reply(null, 204);
    // the page opens without groups (#58), so each test generates first; Edit then loads the saved ones
    if (method === 'GET' && path === GROUPS) {
      return reply(loads++ === 0 ? { draft: [], published: [] } : { draft, published: draft.map(item => ({ ...item, status: 'PUBLISHED' })) });
    }
    if (path === '/api/subject-editions/7/assignments/1') {
      return reply({ id: 1, name: 'Test Project', type: 'PROJECT', date: '2026-12-01', weight: 60, grouping: rule });
    }
    if (method === 'PUT' && path.startsWith(GROUPS)) {
      const body = JSON.parse(String(init?.body));
      saves.push({ path, body });
      return saveReply(body);
    }
    throw new Error(`Unexpected request: ${method} ${path}`);
  }));
  return saves;
}

function open() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/subject-editions/7/assignments/1/groups']}><TeacherArea currentUser={{ number: 9, name: 'Test Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

const card = (name: string) => screen.getByText(name).closest('.sm-card') as HTMLElement;
const save = () => screen.getByRole('button', { name: 'Save groups' });

async function generateAndEdit() {
  fireEvent.click(await screen.findByRole('button', { name: 'Generate groups' }, { timeout: 3000 }));
  fireEvent.click(await screen.findByRole('button', { name: 'Edit groups' }, { timeout: 3000 }));
  await screen.findByRole('button', { name: 'Save groups' });
}

function move(name: string, to: string) {
  fireEvent.click(screen.getByRole('button', { name: `Move ${name}` }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByLabelText(new RegExp(to)));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Move' }));
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('edit groups (teacher)', () => {
  it('moves a student from the generate preview, warns about the size and saves the drafts', async () => {
    const saves = backend(() => reply([group(11, 1, [rui]), group(12, 2, [eva, leo, ana])]));
    open();
    await generateAndEdit();

    move('Test Ana', 'Group 2');

    expect(within(card('Group 1')).getByText('Smaller than the minimum of 2.')).toBeTruthy();
    expect(within(card('Group 2')).getByText('Test Ana')).toBeTruthy();
    fireEvent.click(save());

    await waitFor(() => expect(saves).toEqual([{ path: `${GROUPS}/draft`, body: { groups: [{ id: 11, members: [50002] }, { id: 12, members: [50003, 50004, 50001] }] } }]));
    expect(await screen.findByText('Groups saved.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save groups' })).toBeNull();
    expect(within(card('Group 2')).getByText('Test Ana')).toBeTruthy();
  });

  it('adds a group, and saving waits until it has someone', async () => {
    const saves = backend(() => reply([group(11, 1, [ana, rui]), group(12, 2, [eva]), group(13, 3, [leo])]));
    open();
    await generateAndEdit();

    fireEvent.click(screen.getByRole('button', { name: 'Add group' }));
    expect(within(card('Group 3')).getByText("No students yet. Move someone in or remove it, an empty group can't be saved.")).toBeTruthy();
    expect(save().hasAttribute('disabled')).toBe(true);
    move('Test Leo', 'Group 3');
    fireEvent.click(save());

    await waitFor(() => expect(saves[0].body).toEqual({ groups: [{ id: 11, members: [50001, 50002] }, { id: 12, members: [50003] }, { id: null, members: [50004] }] }));
  });

  it('a student left out of every group blocks saving until they have one again', async () => {
    backend(() => reply(draft));
    open();
    await generateAndEdit();

    fireEvent.click(screen.getByRole('button', { name: 'Remove group 1' }));

    expect(screen.getByText('2 students without a group')).toBeTruthy();
    expect(save().hasAttribute('disabled')).toBe(true);
    move('Test Ana', 'Group 1');
    move('Test Rui', 'Group 1');
    expect(screen.queryByText(/without a group/)).toBeNull();
    expect(save().hasAttribute('disabled')).toBe(false);
  });

  it("published groups save as published, and the toast says who's told", async () => {
    const saves = backend(() => reply(draft.map(item => ({ ...item, status: 'PUBLISHED' }))));
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Generate groups' }, { timeout: 3000 }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm and publish' }, { timeout: 3000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirm and publish' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(await screen.findByRole('button', { name: 'Edit groups' }));

    expect(await screen.findByText(/These groups are published/)).toBeTruthy();
    fireEvent.click(save());

    await waitFor(() => expect(saves[0]?.path).toBe(`${GROUPS}/published`));
    expect(await screen.findByText('Groups saved. The students whose group changed are told.')).toBeTruthy();
  });

  it("the backend's code is a banner, and Cancel drops the edit", async () => {
    backend(() => reply({ code: 'STUDENT_WITHOUT_GROUP', params: { numbers: [50009] } }, 400));
    open();
    await generateAndEdit();

    move('Test Ana', 'Group 2');
    fireEvent.click(save());
    expect(await screen.findByText('Every student has to be in a group before saving.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('button', { name: 'Save groups' })).toBeNull();
    expect(within(card('Group 1')).getByText('Test Ana')).toBeTruthy();
  });
});
