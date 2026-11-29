import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffArea } from '../src/pages/staff/StaffArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { StudentRecordData } from '../src/types/studentDirectory';

const record: StudentRecordData = {
  profile: {
    number: 50001, name: 'Ana Silva', banner: null, pfp: null, aboutMe: null, skills: [], interests: [], languages: [], tutorBadges: [], achievements: [],
    privateProfile: { institutionalEmail: '50001@school.pt', degree: 'Test Informatics', curricularYear: 2, personalityProfile: null, attendance: null, hasAcademicHistory: false },
  },
  personalEmail: 'ana.personal@example.com', accountStatus: 'ACTIVE', statuteType: null, statuteEndDate: null,
  averageGrade: null, categoryLevels: [], enrolments: [],
};
const degrees = [{ id: 1, name: 'Test Informatics', curricularYears: 3 }, { id: 2, name: 'Test Architecture', curricularYears: 5 }];
const reply = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status });

// GET gives the record and the degrees, the PUT is answered by the test
function backend(save: (body: unknown) => Response = () => reply(record)) {
  const sent: unknown[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    if (url.pathname === '/api/degrees/') return reply(degrees);
    if (url.pathname === '/api/students/50001' && init?.method === 'PUT') {
      const body: unknown = JSON.parse(String(init.body));
      sent.push(body);
      return save(body);
    }
    if (url.pathname === '/api/students/50001') return reply(record);
    throw new Error(`Unexpected request: ${url.pathname}`);
  }));
  return sent;
}

function open() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/students/50001']}><StaffArea currentUser={{ number: 9, name: 'Test Staff', institutionalEmail: 'staff@school.pt', role: 'STAFF', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

async function openDialog() {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  return within(await screen.findByRole('dialog', { name: 'Edit' }));
}
const field = (dialog: ReturnType<typeof within>, label: string) => dialog.getByLabelText(label) as HTMLInputElement | HTMLSelectElement;
const yearOptions = (dialog: ReturnType<typeof within>) =>
  [...(field(dialog, 'Curricular year') as HTMLSelectElement).options].map(option => option.value).filter(Boolean);
const save = (dialog: ReturnType<typeof within>) => fireEvent.click(dialog.getByRole('button', { name: 'Save' }));

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('edit student (staff)', () => {
  it('opens with the current name, email, degree and year', async () => {
    backend();
    open();
    const dialog = await openDialog();

    expect((await dialog.findByLabelText('Name') as HTMLInputElement).value).toBe('Ana Silva');
    expect(field(dialog, 'Personal email').value).toBe('ana.personal@example.com');
    expect(field(dialog, 'Degree programme').value).toBe('1');
    expect(field(dialog, 'Curricular year').value).toBe('2');
  });

  it('only lists the years of the chosen degree programme', async () => {
    backend();
    open();
    const dialog = await openDialog();
    await dialog.findByLabelText('Name');
    expect(yearOptions(dialog)).toEqual(['1', '2', '3']);

    fireEvent.change(field(dialog, 'Degree programme'), { target: { value: '2' } });
    expect(yearOptions(dialog)).toEqual(['1', '2', '3', '4', '5']);
    // year 2 is in both, so it stays
    expect(field(dialog, 'Curricular year').value).toBe('2');
  });

  it('clears the year when the new programme does not have it', async () => {
    backend();
    open();
    const dialog = await openDialog();
    await dialog.findByLabelText('Name');
    fireEvent.change(field(dialog, 'Degree programme'), { target: { value: '2' } });
    fireEvent.change(field(dialog, 'Curricular year'), { target: { value: '5' } });
    fireEvent.change(field(dialog, 'Degree programme'), { target: { value: '1' } });

    expect(field(dialog, 'Curricular year').value).toBe('');
  });

  it('saves the trimmed changes, confirms them and shows the new values', async () => {
    const edited: StudentRecordData = {
      ...record, personalEmail: 'ana.new@example.com',
      profile: { ...record.profile, name: 'Ana Sousa', privateProfile: { ...record.profile.privateProfile!, degree: 'Test Architecture', curricularYear: 4 } },
    };
    const sent = backend(() => reply(edited));
    open();
    const dialog = await openDialog();
    fireEvent.change(await dialog.findByLabelText('Name'), { target: { value: '  Ana Sousa ' } });
    fireEvent.change(field(dialog, 'Personal email'), { target: { value: ' ana.new@example.com ' } });
    fireEvent.change(field(dialog, 'Degree programme'), { target: { value: '2' } });
    fireEvent.change(field(dialog, 'Curricular year'), { target: { value: '4' } });
    save(dialog);

    expect(await screen.findByText('Student saved.')).toBeTruthy();
    expect(sent).toEqual([{ name: 'Ana Sousa', personalEmail: 'ana.new@example.com', degreeId: 2, curricularYear: 4 }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('ana.new@example.com')).toBeTruthy();
    expect(screen.getAllByText('Ana Sousa').length).toBeGreaterThan(0);
  });

  it('shows an invalid email under the email field', async () => {
    backend(() => reply({ code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'personalEmail', code: 'EMAIL' }] }, 400));
    open();
    const dialog = await openDialog();
    fireEvent.change(await dialog.findByLabelText('Personal email'), { target: { value: 'not-an-email' } });
    save(dialog);

    expect(await dialog.findByText('Enter a valid email address.')).toBeTruthy();
    expect(field(dialog, 'Personal email').getAttribute('aria-invalid')).toBe('true');
  });

  it('shows an email used by another account under the email field and keeps the dialog open', async () => {
    backend(() => reply({ code: 'PERSONAL_EMAIL_ALREADY_EXISTS' }, 409));
    open();
    const dialog = await openDialog();
    fireEvent.change(await dialog.findByLabelText('Personal email'), { target: { value: 'taken@example.com' } });
    save(dialog);

    expect(await dialog.findByText('This personal email is already used by another account.')).toBeTruthy();
    expect(field(dialog, 'Personal email').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('dialog').querySelector('.sm-banner')).toBeNull();
    expect(screen.getByText('ana.personal@example.com')).toBeTruthy();
  });

  it('shows a year outside the degree under the curricular year', async () => {
    backend(() => reply({ code: 'CURRICULAR_YEAR_NOT_IN_DEGREE', params: { years: 3 } }, 400));
    open();
    const dialog = await openDialog();
    await dialog.findByLabelText('Name');
    save(dialog);

    expect(await dialog.findByText('This degree programme only has 3 years.')).toBeTruthy();
    expect(field(dialog, 'Curricular year').getAttribute('aria-invalid')).toBe('true');
  });

  it('shows a degree that is gone in a banner', async () => {
    backend(() => reply({ code: 'DEGREE_NOT_FOUND' }, 400));
    open();
    const dialog = await openDialog();
    await dialog.findByLabelText('Name');
    save(dialog);

    expect(await dialog.findByText("This degree programme isn't registered.")).toBeTruthy();
    expect(screen.getByRole('dialog').querySelector('.sm-banner')).toBeTruthy();
  });

  it('closes without saving when cancelled', async () => {
    const sent = backend();
    open();
    const dialog = await openDialog();
    fireEvent.click(await dialog.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(sent).toEqual([]);
  });
});
