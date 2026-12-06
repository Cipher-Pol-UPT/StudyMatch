import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffSubjectsPage } from '../src/pages/staff/StaffSubjectsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';

const mocks = vi.hoisted(() => ({ assignSectionTeacher: vi.fn(), updateSubject: vi.fn(), getCurrentEdition: vi.fn() }));

const maths = { id: 1, code: 'MAT1', name: 'Maths', ects: 6, category: { id: 1, name: 'Programming' }, degrees: [], weeklySessions: [] };
const one = { number: 100, name: 'Teacher One' };
const two = { number: 101, name: 'Teacher Two' };
const edition = {
  id: 10, academicYear: 2026, subject: maths, teachers: [one, two], classSections: ['T1', 'T2'],
  sectionTeachers: [{ classSection: 'T1', teacher: one }, { classSection: 'T2', teacher: null }],
};

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([maths])),
  getSubject: vi.fn(),
  registerSubject: vi.fn(),
  registerEdition: vi.fn(),
  getCurrentEdition: mocks.getCurrentEdition,
  updateSubject: mocks.updateSubject,
  assignSectionTeacher: mocks.assignSectionTeacher,
}));
vi.mock('../src/api/timetables', () => ({
  getTeachers: vi.fn(() => Promise.resolve([one, two, { number: 102, name: 'Teacher Three' }])),
}));

async function openClasses() {
  render(<StudyMatchProvider><MemoryRouter><StaffSubjectsPage /></MemoryRouter></StudyMatchProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Maths' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit subject' });
  return within(await within(dialog).findByRole('region', { name: 'Classes and their teachers' }));
}

const teacherOf = (classes: ReturnType<typeof within>, section: string) =>
  classes.getByLabelText(`Teacher of ${section}`) as HTMLSelectElement;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mocks.getCurrentEdition.mockResolvedValue(edition);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('teacher of a class section', () => {
  it("lists each class with its teacher, and one without a teacher as missing", async () => {
    const classes = await openClasses();

    expect(teacherOf(classes, 'T1').value).toBe('100');
    expect(teacherOf(classes, 'T2').value).toBe('');
    expect(classes.getAllByText('No teacher')).toHaveLength(1);
    // only the edition's saved teachers can teach its classes
    expect(within(teacherOf(classes, 'T2')).queryByRole('option', { name: 'Teacher Three' })).toBeNull();
  });

  it('picking a teacher saves it straight away and says so', async () => {
    mocks.assignSectionTeacher.mockResolvedValue({
      ...edition, sectionTeachers: [{ classSection: 'T1', teacher: one }, { classSection: 'T2', teacher: two }],
    });
    const classes = await openClasses();

    fireEvent.change(teacherOf(classes, 'T2'), { target: { value: '101' } });

    await waitFor(() => expect(mocks.assignSectionTeacher).toHaveBeenCalledWith(10, 'T2', 101));
    expect(await screen.findByText('T2 is now taught by Teacher Two.')).toBeTruthy();
    expect(teacherOf(classes, 'T2').value).toBe('101');
    expect(classes.queryByText('No teacher')).toBeNull();
  });

  it("an error shows next to its class and keeps the saved teacher", async () => {
    mocks.assignSectionTeacher.mockRejectedValue({ code: 'TEACHER_NOT_IN_SUBJECT_EDITION' });
    const classes = await openClasses();

    fireEvent.change(teacherOf(classes, 'T1'), { target: { value: '101' } });

    expect(await classes.findByText("Only one of this subject edition's teachers can teach its class sections.")).toBeTruthy();
    expect(teacherOf(classes, 'T1').value).toBe('100');
  });

  it('removing a teacher who still teaches a class says to move the class first, then it can be removed', async () => {
    mocks.updateSubject.mockRejectedValueOnce({ code: 'TEACHER_STILL_TEACHES_SECTION', params: { classSections: 'T1' } });
    const classes = await openClasses();
    const dialog = within(screen.getByRole('dialog', { name: 'Edit subject' }));

    fireEvent.click(dialog.getByRole('button', { name: 'Remove Teacher One' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await dialog.findByText('A teacher you removed still teaches T1. Give those class sections another teacher first.')).toBeTruthy();

    // T1 moves to Teacher Two, then saving without Teacher One works
    mocks.assignSectionTeacher.mockResolvedValue({
      ...edition, sectionTeachers: [{ classSection: 'T1', teacher: two }, { classSection: 'T2', teacher: null }],
    });
    mocks.updateSubject.mockResolvedValue(maths);
    fireEvent.change(teacherOf(classes, 'T1'), { target: { value: '101' } });
    await waitFor(() => expect(teacherOf(classes, 'T1').value).toBe('101'));
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mocks.updateSubject).toHaveBeenLastCalledWith(1, { name: 'Maths', ects: 6, weeklySessions: [], teacherNumbers: [101] }));
  });

  it('an edition with no classes says so', async () => {
    mocks.getCurrentEdition.mockResolvedValue({ ...edition, classSections: [], sectionTeachers: [] });
    const classes = await openClasses();

    expect(classes.getByText('This edition has no classes yet.')).toBeTruthy();
  });
});
