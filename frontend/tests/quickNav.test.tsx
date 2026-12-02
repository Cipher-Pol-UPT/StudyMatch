import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BookOpen, ClipboardList, House, Users } from 'lucide-react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMySubjects } from '../src/api/enrolments';
import { getEditionStudents, getMySubjectEditions, getStudents } from '../src/api/studentDirectory';
import { getSubjects } from '../src/api/subjects';
import { GO_TO } from '../src/components/navigation/goTo';
import { QuickNav, type QuickPage } from '../src/components/navigation/QuickNav';
import { matches, type QuickItem } from '../src/components/navigation/quickSearch';
import i18n from '../src/i18n';
import { ADMIN_SECTIONS } from '../src/pages/admin/sections';
import { STAFF_SECTIONS } from '../src/pages/staff/sections';
import { SECTIONS } from '../src/pages/student/sections';
import { TEACHER_SECTIONS } from '../src/pages/teacher/sections';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { Role } from '../src/types/enums';

vi.mock('../src/api/studentDirectory', () => ({ getStudents: vi.fn(), getMySubjectEditions: vi.fn(), getEditionStudents: vi.fn() }));
vi.mock('../src/api/subjects', () => ({ getSubjects: vi.fn() }));
vi.mock('../src/api/enrolments', () => ({ getMySubjects: vi.fn() }));

const pages: QuickPage[] = [
  { key: 'home', label: 'Home', icon: House, path: '/' },
  { key: 'students', label: 'Students', icon: Users, path: '/students' },
  { key: 'subjects', label: 'Subjects', icon: BookOpen, path: '/subjects' },
  { key: 'assignments', label: 'Assignments', icon: ClipboardList, path: '/assignments' },
];

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

function start(role: Role, at = '/') {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[at]}>
        <QuickNav role={role} pages={pages} />
        <input aria-label="Some field" />
        <Where />
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}

const where = () => screen.getByTestId('where').textContent;
const press = (key: string, options: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key, ...options });
const menu = () => screen.findByRole('dialog', { name: 'Go to' });
const search = () => screen.getByRole('combobox');
const options = () => screen.queryAllByRole('option').map(option => option.querySelector('.quick-nav__label')?.textContent);

beforeEach(async () => {
  await i18n.changeLanguage('en');
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('quick way to move around (#537)', () => {
  it('opens with Ctrl K, filters the pages and opens the one picked with Enter', async () => {
    start('ADMIN');
    press('k', { ctrlKey: true });
    await menu();
    await waitFor(() => expect(document.activeElement).toBe(search()));
    expect(options()).toEqual(['Home', 'Students', 'Subjects', 'Assignments']);
    fireEvent.change(search(), { target: { value: 'sub' } });
    expect(options()).toEqual(['Subjects']);
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(where()).toBe('/subjects');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('moves through the results with the arrows and opens a page with a click', async () => {
    start('ADMIN');
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await menu();
    expect(search().getAttribute('aria-activedescendant')).toContain('page-home');
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(search().getAttribute('aria-activedescendant')).toContain('page-students');
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    expect(search().getAttribute('aria-activedescendant')).toContain('page-assignments');
    fireEvent.click(screen.getByRole('option', { name: /Students/ }));
    expect(where()).toBe('/students');
  });

  it('scrolls the option picked with the arrows into view', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    start('ADMIN');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    expect(scroll.mock.contexts.at(-1)).toBe(screen.getByRole('option', { name: /Assignments/ }));
    expect(scroll).toHaveBeenLastCalledWith({ block: 'nearest' });
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  it('keeps the search button named when its text is hidden on a phone', () => {
    start('ADMIN');
    expect(screen.getByRole('button', { name: 'Search' }).getAttribute('aria-label')).toBe('Search');
  });

  it('says when nothing matches', async () => {
    start('ADMIN');
    press('k', { metaKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'zzz' } });
    expect(screen.getByRole('status').textContent).toBe('Nothing matches “zzz”.');
    expect(getSubjects).not.toHaveBeenCalled();
  });

  it('goes to a page with G and its letter', () => {
    start('ADMIN');
    press('g');
    press('s');
    expect(where()).toBe('/students');
    press('g');
    press('a');
    expect(where()).toBe('/assignments');
  });

  it('ignores the letter when it comes too late, and keys typed in a field', () => {
    start('ADMIN');
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    press('g');
    now.mockReturnValue(3000);
    press('s');
    expect(where()).toBe('/');
    fireEvent.keyDown(screen.getByLabelText('Some field'), { key: 'g' });
    fireEvent.keyDown(screen.getByLabelText('Some field'), { key: 's' });
    expect(where()).toBe('/');
  });

  it('lists the shortcuts when ? is pressed', async () => {
    start('ADMIN');
    press('?');
    const sheet = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    const rows = [...sheet.querySelectorAll('dd')].map(row => row.textContent);
    expect(rows).toEqual(['Open the search', 'Show these shortcuts', 'Home', 'Students', 'Subjects', 'Assignments']);
    expect(within(sheet).getAllByText('G')).toHaveLength(4);
    expect(within(sheet).getByText('S')).toBeTruthy();
  });

  it('opens the shortcuts from the menu, for when there is no ? key', async () => {
    start('ADMIN');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(await screen.findByRole('dialog', { name: 'Keyboard shortcuts' })).toBeTruthy();
  });

  it('finds staff a subject from the list and a student on the server', async () => {
    vi.mocked(getSubjects).mockResolvedValue([{ id: 4, code: 'QS', name: 'Software Quality' }] as never);
    vi.mocked(getStudents).mockResolvedValue({ content: [{ number: 50003, name: 'Ana Costa', degree: 'Informatics' }] } as never);
    start('STAFF');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'quality' } });
    await waitFor(() => expect(options()).toEqual(['QS · Software Quality']));
    fireEvent.change(search(), { target: { value: 'ana' } });
    await waitFor(() => expect(options()).toEqual(['Ana Costa']));
    expect(getStudents).toHaveBeenCalledWith('search=ana');
    expect(screen.getByRole('option', { name: /Ana Costa/ }).textContent).toContain('50003 · Informatics');
    fireEvent.click(screen.getByRole('option', { name: /Ana Costa/ }));
    expect(where()).toBe('/students/50003');
  });

  it('opens a staff subject in its edit dialog', async () => {
    vi.mocked(getSubjects).mockResolvedValue([{ id: 4, code: 'QS', name: 'Software Quality' }] as never);
    start('STAFF');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'qs' } });
    fireEvent.click(await screen.findByRole('option', { name: /Software Quality/ }));
    expect(where()).toBe('/subjects?edit=4');
  });

  it('says when the student search fails and tries again with the next search', async () => {
    vi.mocked(getSubjects).mockResolvedValue([]);
    vi.mocked(getStudents)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ content: [{ number: 50003, name: 'Ana Costa', degree: 'Informatics' }] } as never);
    start('STAFF');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'ana' } });
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe("Students couldn't be searched. Change what you typed to try again."));
    fireEvent.change(search(), { target: { value: 'ana c' } });
    await waitFor(() => expect(options()).toEqual(['Ana Costa']));
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('waits for two letters before asking the server', async () => {
    vi.mocked(getSubjects).mockResolvedValue([]);
    start('STAFF');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'a' } });
    await act(() => new Promise(resolve => setTimeout(resolve, 300)));
    expect(getStudents).not.toHaveBeenCalled();
  });

  it("finds a teacher's subjects this year and the students in them", async () => {
    vi.mocked(getMySubjectEditions).mockResolvedValue([
      { id: 7, academicYear: 2026, subject: { code: 'QS', name: 'Software Quality' } },
      { id: 3, academicYear: 2025, subject: { code: 'QS', name: 'Software Quality' } },
    ] as never);
    vi.mocked(getEditionStudents).mockResolvedValue([{ number: 50003, name: 'Ana Costa' }] as never);
    start('TEACHER');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'quality' } });
    await waitFor(() => expect(options()).toEqual(['QS · Software Quality', 'Ana Costa']));
    expect(getEditionStudents).toHaveBeenCalledTimes(1);
    expect(getEditionStudents).toHaveBeenCalledWith(7);
    fireEvent.click(screen.getByRole('option', { name: /Ana Costa/ }));
    expect(where()).toBe('/subject-editions/7/students/50003');
  });

  it("finds a student's subjects this year", async () => {
    vi.mocked(getMySubjects).mockResolvedValue([
      { subjectEditionId: 9, subjectCode: 'QS', subjectName: 'Software Quality', academicYear: 2026 },
      { subjectEditionId: 2, subjectCode: 'BD', subjectName: 'Databases', academicYear: 2025 },
    ] as never);
    start('STUDENT');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'q' } });
    await waitFor(() => expect(options()).toEqual(['QS · Software Quality']));
    fireEvent.change(search(), { target: { value: 'databases' } });
    expect(options()).toEqual([]);
    fireEvent.change(search(), { target: { value: 'software' } });
    fireEvent.click(screen.getByRole('option', { name: /Software Quality/ }));
    expect(where()).toBe('/subjects/9');
  });

  it('keeps the pages when the rest fails to load', async () => {
    vi.mocked(getMySubjects).mockRejectedValue(new Error('offline'));
    start('STUDENT');
    press('k', { ctrlKey: true });
    await menu();
    fireEvent.change(search(), { target: { value: 'home' } });
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain("Only pages are listed"));
    expect(options()).toEqual(['Home']);
    // with no page matching either, the failure still shows instead of "Nothing matches"
    fireEvent.change(search(), { target: { value: 'software' } });
    expect(options()).toEqual([]);
    expect(screen.getByRole('status').textContent).toContain('Only pages are listed');
  });
});

describe('quick search matching', () => {
  const item: QuickItem = { id: 'x', group: 'students', label: 'João Gonçalves', hint: '50003 · Informatics', icon: Users, path: '/' };

  it('ignores accents and case, and needs every word', () => {
    expect(matches(item, 'joao')).toBe(true);
    expect(matches(item, 'GONÇ 500')).toBe(true);
    expect(matches(item, 'joao silva')).toBe(false);
  });

  it('matches the start of a word, not the middle', () => {
    expect(matches(item, 'info')).toBe(true);
    expect(matches(item, 'alves')).toBe(false);
    expect(matches({ ...item, label: 'AF_CTRL · Management Control' }, 'ctrl')).toBe(true);
  });
});

describe('go to letters', () => {
  const roles = { ADMIN: ADMIN_SECTIONS, STAFF: STAFF_SECTIONS, TEACHER: TEACHER_SECTIONS, STUDENT: SECTIONS };

  it.each(Object.entries(roles))('gives every %s menu page its own letter', (_, sections) => {
    const keys = ['home', ...sections.filter(section => section.ready).map(section => section.key)];
    const letters = keys.map(key => GO_TO[key]);
    expect(letters.every(Boolean)).toBe(true);
    expect(new Set(letters).size).toBe(letters.length);
  });
});
