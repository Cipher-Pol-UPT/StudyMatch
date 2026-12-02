import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffSubjectsPage } from '../src/pages/staff/StaffSubjectsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';

const mocks = vi.hoisted(() => ({
  getCurrentEdition: vi.fn(),
  updateSubject: vi.fn(),
}));

const maths = {
  id: 1, code: 'MAT1', name: 'Maths', ects: 6, category: { id: 1, name: 'Programming' },
  degrees: [{ degreeId: 1, degreeName: 'Computer Science', curricularYear: 1, semester: 1 }],
  weeklySessions: [{ minutes: 120, roomType: 'CLASSROOM' }],
};
const edition = {
  id: 10, academicYear: 2026, subject: maths, classSections: ['T1'],
  sectionTeachers: [{ classSection: 'T1', teacher: { number: 100, name: 'Teacher One' } }],
  teachers: [{ number: 100, name: 'Teacher One' }, { number: 101, name: 'Teacher Two' }],
};

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([maths])),
  getSubject: vi.fn(),
  registerSubject: vi.fn(),
  registerEdition: vi.fn(),
  getCurrentEdition: mocks.getCurrentEdition,
  updateSubject: mocks.updateSubject,
}));
vi.mock('../src/api/timetables', () => ({
  getTeachers: vi.fn(() => Promise.resolve([
    { number: 100, name: 'Teacher One' }, { number: 101, name: 'Teacher Two' }, { number: 102, name: 'Teacher Three' },
  ])),
}));

const renderAt = (path = '/subjects') =>
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><StaffSubjectsPage /></MemoryRouter></StudyMatchProvider>);

async function openEdit() {
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Maths' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit subject' });
  await within(dialog).findByLabelText('Name');
  return dialog;
}

const save = (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mocks.getCurrentEdition.mockResolvedValue(edition);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('edit subject', () => {
  it('opens with the saved values, with code and category locked', async () => {
    const dialog = await openEdit();

    expect((within(dialog).getByLabelText('Name') as HTMLInputElement).value).toBe('Maths');
    expect((within(dialog).getByLabelText('Code') as HTMLInputElement).disabled).toBe(true);
    expect((within(dialog).getByLabelText('Category') as HTMLInputElement).value).toBe('Programming');
    expect((within(dialog).getByLabelText('Category') as HTMLInputElement).disabled).toBe(true);
    expect(within(dialog).getByText('Teachers in 2026/2027 · at least one')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Remove Teacher One' })).toBeTruthy();
    expect(mocks.getCurrentEdition).toHaveBeenCalledWith(1);
  });

  it('saves the name, ECTS and teachers, then shows the new name and confirms it', async () => {
    mocks.updateSubject.mockResolvedValue({ ...maths, name: 'Mathematics', ects: 7 });
    const dialog = await openEdit();

    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: '  Mathematics ' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /increase/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Teacher Two' }));
    await within(dialog).findByRole('option', { name: 'Teacher Three' });
    fireEvent.change(within(dialog).getByLabelText('Add a teacher'), { target: { value: '102' } });
    save(dialog);

    await waitFor(() => expect(mocks.updateSubject).toHaveBeenCalledWith(1, { name: 'Mathematics', ects: 7, weeklySessions: [{ minutes: 120, roomType: 'CLASSROOM' }], teacherNumbers: [100, 102] }));
    expect(await screen.findByText('Subject Mathematics saved.')).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Edit subject' })).toBeNull();
    expect(screen.getByRole('cell', { name: 'Mathematics' })).toBeTruthy();
  });

  it('removing the last teacher says to keep one and refuses to save', async () => {
    const dialog = await openEdit();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Teacher One' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Teacher Two' }));
    save(dialog);

    expect(within(dialog).getByRole('alert').textContent).toBe('Keep at least one teacher in this edition.');
    expect(mocks.updateSubject).not.toHaveBeenCalled();
  });

  it('a teacher who still teaches a class shows under the teachers, and a taken field under its field', async () => {
    mocks.updateSubject.mockRejectedValueOnce({ code: 'TEACHER_STILL_TEACHES_SECTION', params: { classSections: 'T1' } });
    const dialog = await openEdit();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove Teacher Two' }));
    save(dialog);

    expect((await within(dialog).findByRole('alert')).textContent)
      .toBe('A teacher you removed still teaches T1. Give those class sections another teacher first.');
    expect(screen.getByRole('dialog', { name: 'Edit subject' })).toBeTruthy();

    mocks.updateSubject.mockRejectedValueOnce({ code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'name', code: 'NOT_BLANK' }] });
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: ' ' } });
    save(dialog);

    expect(await within(dialog).findByText(i18n.t('validation.NOT_BLANK'))).toBeTruthy();
  });

  it('a subject with no edition this year changes only its name and ECTS', async () => {
    mocks.getCurrentEdition.mockRejectedValue({ code: 'NOT_FOUND' });
    mocks.updateSubject.mockResolvedValue({ ...maths, ects: 5 });
    const dialog = await openEdit();

    expect(within(dialog).getByText('This subject has no edition this year, so only its name and ECTS can change here.')).toBeTruthy();
    expect(within(dialog).queryByLabelText('Add a teacher')).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: /decrease/i }));
    save(dialog);

    await waitFor(() => expect(mocks.updateSubject).toHaveBeenCalledWith(1, { name: 'Maths', ects: 5, weeklySessions: [{ minutes: 120, roomType: 'CLASSROOM' }] }));
  });

  it('closes without saving when cancelled', async () => {
    const dialog = await openEdit();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog', { name: 'Edit subject' })).toBeNull();
    expect(mocks.updateSubject).not.toHaveBeenCalled();
  });

  it('opens the subject from the quick search link, and closes for good (#537)', async () => {
    renderAt('/subjects?edit=1');

    const dialog = await screen.findByRole('dialog', { name: 'Edit subject' });
    expect((await within(dialog).findByLabelText('Name') as HTMLInputElement).value).toBe('Maths');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit subject' })).toBeNull());
  });
});
