import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { AssignmentData } from '../src/types/assignments';
import type { GradeColumn, GradeSheetData } from '../src/types/grades';
import type { EditionStudentData, SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'SQ', name: 'Software Quality', ects: 6, category: { id: 1, name: 'Software' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Teacher' }], classSections: ['A'] };
const enrolled: EditionStudentData[] = [
  { number: 50001, name: 'Ana Silva', classSection: 'A', personalityProfile: null, categoryLevel: null, attendance: null },
  { number: 50002, name: 'Rui Costa', classSection: 'A', personalityProfile: null, categoryLevel: null, attendance: null },
];
const project: GradeColumn = { id: 1, name: 'Project 1', type: 'PROJECT', weight: 60, groupWork: true, inUse: false };
const exam: GradeColumn = { id: 2, name: 'Exam', type: 'EXAM', weight: 30, groupWork: false, inUse: false };
const projectInFull: AssignmentData = { id: 1, name: 'Project 1', type: 'PROJECT', date: '2099-12-18', weight: 60, grouping: {
  minSize: 2, optimalSize: 3, maxSize: 4, sameClass: true, separations: [{ firstStudent: 50001, secondStudent: 50002 }],
} };
const sheet = (assignments: GradeColumn[]): GradeSheetData => ({ assignments, students: [], weightsComplete: false });
const reply = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });

// the grade sheet answers in order, so the second one can show the change; every PUT and DELETE is kept
function backend(sheets: GradeSheetData[], onChange: () => Response = () => reply(projectInFull)) {
  const sent: { method: string; path: string; body?: unknown }[] = [];
  let reads = 0;
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    const method = init?.method ?? 'GET';
    if (url.pathname === '/api/subject-editions/') return reply([edition]);
    if (url.pathname === '/api/subject-editions/7/students') return reply(enrolled);
    if (url.pathname === '/api/subject-editions/7/grades') return reply(sheets[Math.min(reads++, sheets.length - 1)]);
    if (url.pathname === '/api/subject-editions/7/assignments/1' && method === 'GET') return reply(projectInFull);
    if (url.pathname.startsWith('/api/subject-editions/7/assignments/') && (method === 'PUT' || method === 'DELETE')) {
      sent.push({ method, path: url.pathname, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      return onChange();
    }
    throw new Error(`Unexpected request: ${method} ${url.pathname}`);
  }));
  return sent;
}

function openAssignments() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/subject-editions/7/assignments']}><TeacherArea currentUser={{ number: 9, name: 'Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

const editButton = (name: string) => screen.findByRole('button', { name: i18n.t('assignments.edit', { name }) });
const deleteButton = (name: string) => screen.findByRole('button', { name: i18n.t('assignments.delete', { name }) });

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('edit and delete an assignment (teacher)', () => {
  it('opens the form filled in, counts its own weight as free and saves the change', async () => {
    const renamed: GradeColumn = { ...project, name: 'Project A' };
    const sent = backend([sheet([project, exam]), sheet([renamed, exam])], () => reply({ ...projectInFull, name: 'Project A' }));
    openAssignments();
    fireEvent.click(await editButton('Project 1'));
    const dialog = within(await screen.findByRole('dialog', { name: i18n.t('assignments.editTitle') }));

    const name = await dialog.findByLabelText(`${i18n.t('assignments.name')} *`);
    expect((name as HTMLInputElement).value).toBe('Project 1');
    expect((dialog.getByLabelText(`${i18n.t('assignments.date')} *`) as HTMLInputElement).value).toBe('2099-12-18');
    expect(dialog.getByText(i18n.t('assignments.weightLeft', { remaining: 70 }))).toBeTruthy();
    expect(dialog.getByRole('switch', { name: i18n.t('assignments.groupWork') }).getAttribute('aria-checked')).toBe('true');
    expect(dialog.getByRole('switch', { name: i18n.t('assignments.sameClass') }).getAttribute('aria-checked')).toBe('true');
    expect(dialog.getByText('Ana Silva ↔ Rui Costa')).toBeTruthy();
    fireEvent.change(name, { target: { value: 'Project A' } });
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('assignments.save') }));

    expect(await screen.findByText(i18n.t('assignments.updated', { name: 'Project A' }))).toBeTruthy();
    expect(sent).toEqual([{ method: 'PUT', path: '/api/subject-editions/7/assignments/1', body: {
      name: 'Project A', type: 'PROJECT', date: '2099-12-18', weight: 60,
      grouping: { minSize: 2, optimalSize: 3, maxSize: 4, sameClass: true, separations: [{ firstStudent: 50001, secondStudent: 50002 }] },
    } }]);
    expect(await screen.findByRole('cell', { name: 'Project A' })).toBeTruthy();
  });

  it('asks before deleting, and Cancel sends nothing', async () => {
    const sent = backend([sheet([project, exam])]);
    openAssignments();
    fireEvent.click(await deleteButton('Exam'));
    const dialog = within(await screen.findByRole('dialog', { name: i18n.t('assignments.deleteTitle', { name: 'Exam' }) }));

    expect(dialog.getByText(i18n.t('assignments.deleteDescription'))).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('ui.cancel') }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent).toEqual([]);
  });

  it('deletes once confirmed and takes it off the list', async () => {
    const sent = backend([sheet([project, exam]), sheet([project])], () => reply(null, 204));
    openAssignments();
    fireEvent.click(await deleteButton('Exam'));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('assignments.deleteConfirm') }));

    expect(await screen.findByText(i18n.t('assignments.deleted', { name: 'Exam' }))).toBeTruthy();
    expect(sent).toEqual([{ method: 'DELETE', path: '/api/subject-editions/7/assignments/2', body: undefined }]);
    await waitFor(() => expect(screen.queryByRole('cell', { name: 'Exam' })).toBeNull());
  });

  it('says why when it got graded in the meantime', async () => {
    backend([sheet([project, exam])], () => reply({ code: 'ASSIGNMENT_IN_USE' }, 409));
    openAssignments();
    fireEvent.click(await deleteButton('Exam'));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('assignments.deleteConfirm') }));

    expect(await dialog.findByText(i18n.t('errors.ASSIGNMENT_IN_USE'))).toBeTruthy();
  });

  it('turns both off for one in use and says why, the others stay available', async () => {
    backend([sheet([{ ...project, inUse: true }, exam])]);
    openAssignments();

    for (const button of [await editButton('Project 1'), await deleteButton('Project 1')]) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
      expect(button.getAttribute('aria-describedby')).toBeTruthy();
      expect(document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent).toBe(i18n.t('assignments.inUse'));
    }
    for (const button of [await editButton('Exam'), await deleteButton('Exam')]) {
      expect((button as HTMLButtonElement).disabled).toBe(false);
    }
  });
});
