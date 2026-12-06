import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AssignmentData } from '../src/types/assignments';
import type { GradeColumn } from '../src/types/grades';
import type { AssignmentGroupsData, GroupData, GroupImportData, SavedGroupMemberData } from '../src/types/groups';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'TST', name: 'Test Subject', ects: 6, category: { id: 1, name: 'Test Category' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Test Teacher' }], classSections: ['T1'] };
const project: GradeColumn = { id: 1, name: 'Test Project', type: 'PROJECT', weight: 60, groupWork: true, inUse: false };
const assignment: AssignmentData = { id: 1, name: 'Test Project', type: 'PROJECT', date: '2026-12-10', weight: 60, grouping: { minSize: 3, optimalSize: 3, maxSize: 4, sameClass: false, separations: [] } };
const member = (number: number, name: string): SavedGroupMemberData => ({ number, name, classSection: 'T1', attendanceApplicable: true, blocked: false });
const group = (id: number, number: number, members: SavedGroupMemberData[], status: GroupData['status']): GroupData =>
  ({ id, number, status, size: members.length, sharedLanguages: ['ENGLISH'], members, summary: { level: null, attendance: null, personality: null } });
const ana = member(50001, 'Test Ana');
const rui = member(50002, 'Test Rui');
const eva = member(50003, 'Test Eva');
const leo = member(50004, 'Test Leo');
const ines = member(50005, 'Test Ines');
const published = [group(11, 1, [ana, rui], 'PUBLISHED'), group(12, 2, [eva, leo, ines], 'PUBLISHED')];
// Ana, Rui and Eva kept their group from the file, Leo and Ines were left out and Ines went to the first group
const preview: GroupImportData = {
  imported: 3, skipped: [], leftover: 2, placed: [50005],
  groups: [
    { origin: 'IMPORTED', group: group(31, 1, [ana, rui, eva, ines], 'DRAFT') },
    { origin: 'LEFTOVER', group: group(32, 2, [leo], 'DRAFT') },
  ],
};
const reply = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });
const GROUPS = '/api/subject-editions/7/assignments/1/groups';

// the page asks for the assignment and its saved groups; importing reads the assignment's rule and posts the file
function backend(saved: AssignmentGroupsData, imported: () => Response = () => reply(preview, 201), rule: () => Response = () => reply(assignment)) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    const path = url.pathname;
    const method = init?.method ?? 'GET';
    if (path === '/api/subject-editions/') return reply([edition]);
    if (path === '/api/subject-editions/7/grades') return reply({ assignments: [project], students: [], weightsComplete: true });
    if (path === '/api/chats/unread-count') return reply(0);
    // the side menu's waiting tutor applications, none here
    if (path === '/api/academic-years/') return reply([]);
    if (path === '/api/subject-editions/groups/import/template') return new Response('groupNumber,studentNumber\n', { status: 200 });
    calls.push(`${method} ${path}${url.search}`);
    if (method === 'GET' && path === GROUPS) return reply(saved);
    if (method === 'GET' && path === '/api/subject-editions/7/assignments/1') return rule();
    if (method === 'POST' && path === `${GROUPS}/import`) return imported();
    if (method === 'POST' && path === `${GROUPS}/publish`) return reply(null, 204);
    if (method === 'DELETE' && path === `${GROUPS}/draft`) return reply(null, 204);
    if (method === 'GET' && path === `${GROUPS}/export`) return new Response('groupNumber,studentNumber\n', { status: 200 });
    throw new Error(`Unexpected request: ${method} ${path}`);
  }));
  return calls;
}

function open() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/subject-editions/7/assignments/1/groups']}><TeacherArea currentUser={{ number: 9, name: 'Test Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

async function importFile() {
  fireEvent.click(await screen.findByRole('button', { name: 'Import' }, { timeout: 3000 }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(dialog.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(['groupNumber,studentNumber\n1,50001\n'], 'groups.csv', { type: 'text/csv' })] } });
  return dialog;
}

const card = (name: string) => screen.getByText(name).closest('.sm-card') as HTMLElement;

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('import groups (teacher)', () => {
  it('previews the imported and leftover groups and only publishes them on Confirm', async () => {
    const calls = backend({ draft: [], published: [] });
    open();
    await importFile();

    expect(await screen.findByText('Check the imported groups')).toBeTruthy();
    expect(screen.getByText('3 imported, 0 skipped, 2 in leftover groups. Students don\'t see them until you confirm.')).toBeTruthy();
    expect(within(card('Test Ines')).getByText('Imported from the file.')).toBeTruthy();
    expect(within(card('Test Ines')).getByText('Added from the leftovers')).toBeTruthy();
    expect(within(card('Test Leo')).getByText('Leftover group: enrolled students the file left out.')).toBeTruthy();
    // one student is under the assignment's minimum of 3
    expect(within(card('Test Leo')).getByText('Smaller than the minimum of 3.')).toBeTruthy();
    expect(calls).not.toContain(`POST ${GROUPS}/publish`);

    fireEvent.click(screen.getByRole('button', { name: 'Confirm and publish' }));

    expect(await screen.findByText('Groups published. Students can see them now.')).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getAllByText('Published')).toHaveLength(2);
    expect(calls).toEqual([`GET ${GROUPS}`, 'GET /api/subject-editions/7/assignments/1', `POST ${GROUPS}/import`, `POST ${GROUPS}/publish`]);
  });

  it('warns before replacing published groups, and cancelling keeps them', async () => {
    const calls = backend({ draft: [], published });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Import' }, { timeout: 3000 }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Students may have already seen their groups. The imported groups replace them and any manual edits when you confirm.')).toBeTruthy();
    fireEvent.change(dialog.querySelector('input[type="file"]') as HTMLInputElement, { target: { files: [new File(['x'], 'groups.csv', { type: 'text/csv' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel import' }));

    expect(await screen.findByText('Import cancelled. Nothing was published.')).toBeTruthy();
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(within(card('Test Rui')).getByText('Published')).toBeTruthy();
    expect(calls).toContain(`POST ${GROUPS}/import?replacePublished=true`);
    expect(calls).toContain(`DELETE ${GROUPS}/draft`);
    expect(calls).not.toContain(`POST ${GROUPS}/publish`);
  });

  it('lists the invalid rows and lets the teacher choose another file', async () => {
    const calls = backend({ draft: [], published: [] }, () => reply({ code: 'GROUP_IMPORT_INVALID_ROWS', params: { rows: [
      { row: 3, number: 99999, reason: 'UNKNOWN_STUDENT' },
      { row: 5, number: 50002, reason: 'IN_TWO_GROUPS' },
      { row: 6, number: null, reason: 'INVALID' },
    ] } }, 400));
    open();
    const dialog = await importFile();

    expect(await within(dialog).findByText('Some rows of the file need fixing, so nothing was imported.')).toBeTruthy();
    const rows = within(within(dialog).getByRole('table')).getAllByRole('row').slice(1).map(row => row.textContent);
    expect(rows).toEqual([
      '399999No student with this number',
      '550002Student in more than one group',
      '6—Missing or invalid group or student number',
    ]);
    expect(dialog.querySelector('input[type="file"]')).toBeTruthy();
    expect(calls).not.toContain(`POST ${GROUPS}/publish`);
  });

  it('lists the skipped rows in the preview with their reason', async () => {
    backend({ draft: [], published: [] }, () => reply({ ...preview, skipped: [
      { row: 4, number: 60001, reason: 'NOT_ENROLLED' },
      { row: 7, number: 50009, reason: 'BLOCKED' },
    ] }, 201));
    open();
    await importFile();

    expect(await screen.findByText('2 rows skipped')).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Skipped rows' });
    expect(within(table).getAllByRole('row').slice(1).map(row => row.textContent)).toEqual(['460001Not enrolled in this subject', '750009Blocked']);
  });

  it('doesn\'t import anything when the assignment can\'t be read', async () => {
    const calls = backend({ draft: [], published }, undefined, () => reply({ code: 'NOT_FOUND' }, 404));
    open();
    const dialog = await importFile();

    expect(await within(dialog).findByText(i18n.t('errors.NOT_FOUND'))).toBeTruthy();
    expect(screen.queryByText('Check the imported groups')).toBeNull();
    expect(dialog.querySelector('input[type="file"]')).toBeTruthy();
    expect(calls.some(call => call.startsWith(`POST ${GROUPS}/import`))).toBe(false);
  });

  it('shows a file problem in the dialog', async () => {
    backend({ draft: [], published: [] }, () => reply({ code: 'CSV_MISSING_COLUMNS', params: { columns: 'groupNumber' } }, 400));
    open();
    const dialog = await importFile();

    expect(await within(dialog).findByText('The file is missing these columns: groupNumber.')).toBeTruthy();
    expect(screen.queryByText('Check the imported groups')).toBeNull();
  });

  it('downloads the template as groups.csv', async () => {
    backend({ draft: [], published: [] });
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Import' }, { timeout: 3000 }));

    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Download template' }));

    await vi.waitFor(() => expect(names).toEqual(['groups.csv']));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
  });

  it('doesn\'t import when the assignment stopped being group work', async () => {
    const calls = backend({ draft: [], published: [] }, undefined, () => reply({ ...assignment, grouping: null }));
    open();
    const dialog = await importFile();

    expect(await within(dialog).findByText('This assignment is not group work.')).toBeTruthy();
    expect(calls.some(call => call.startsWith(`POST ${GROUPS}/import`))).toBe(false);
  });

  it('lists every problem of a group when it has more than one', async () => {
    const lonely = { ...group(32, 2, [leo], 'DRAFT'), sharedLanguages: [] };
    backend({ draft: [], published: [] }, () => reply({ ...preview, groups: [preview.groups[0], { origin: 'LEFTOVER', group: lonely }] }, 201));
    open();
    await importFile();

    await screen.findByText('Check the imported groups');
    const warnings = card('Test Leo').querySelector('.edit-groups__warnings') as HTMLElement;
    const problems = within(warnings).getAllByRole('listitem').map(item => item.textContent);
    expect(problems).toEqual(['Smaller than the minimum of 3.', 'These students have no language in common.']);
  });
});

describe('export groups (teacher)', () => {
  it.each(['en', 'ja-JP'])('downloads CSV and PDF in English when the app language is %s', async language => {
    // i18next normalizes unsupported tags before the dialog can see them.
    i18n.language = language;
    const calls = backend({ draft: [], published });
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { names.push(this.download); });
    open();

    fireEvent.click(await screen.findByRole('button', { name: 'Export' }, { timeout: 3000 }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'CSV' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Export' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'PDF' }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(names).toEqual(['groups.csv', 'groups.pdf']);
    expect(calls).toContain(`GET ${GROUPS}/export?format=CSV&language=en`);
    expect(calls).toContain(`GET ${GROUPS}/export?format=PDF&language=en`);
  });

  it('can\'t export before any groups are published', async () => {
    backend({ draft: [], published: [] });
    open();

    expect((await screen.findByRole('button', { name: 'Export' }, { timeout: 3000 }) as HTMLButtonElement).disabled).toBe(true);
  });
});
