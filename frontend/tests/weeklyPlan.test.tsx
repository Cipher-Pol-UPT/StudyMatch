import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { StaffSubjectsPage } from '../src/pages/staff/StaffSubjectsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';

const mocks = vi.hoisted(() => ({ updateSubject: vi.fn() }));

const maths = {
  id: 1, code: 'MAT1', name: 'Maths', ects: 6, category: { id: 1, name: 'Programming' }, degrees: [],
  weeklySessions: [{ minutes: 90, roomType: 'CLASSROOM' }, { minutes: 120, roomType: 'LAB' }],
};

vi.mock('../src/api/subjects', () => ({
  getSubjects: vi.fn(() => Promise.resolve([maths])),
  getSubject: vi.fn(),
  registerSubject: vi.fn(),
  registerEdition: vi.fn(),
  // no edition this year, so the dialog only has the subject's own fields and its plan
  getCurrentEdition: vi.fn(() => Promise.reject({ code: 'NOT_FOUND' })),
  updateSubject: mocks.updateSubject,
}));
vi.mock('../src/api/timetables', () => ({ getTeachers: vi.fn(() => Promise.resolve([])) }));

async function openPlan() {
  render(<StudyMatchProvider><MemoryRouter><StaffSubjectsPage /></MemoryRouter></StudyMatchProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Maths' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit subject' });
  return within(await within(dialog).findByRole('region', { name: 'Weekly plan' }));
}

const lengthOf = (plan: ReturnType<typeof within>, number: number) =>
  (plan.getByLabelText(`Session ${number} length`) as HTMLSelectElement).value;

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('weekly plan of a subject', () => {
  it('starts from the saved sessions, with their lengths as hours and the total a week', async () => {
    const plan = await openPlan();

    expect(lengthOf(plan, 1)).toBe('90');
    expect(plan.getByRole('option', { name: '1h30', selected: true })).toBeTruthy();
    expect((plan.getByLabelText('Session 2 room type') as HTMLSelectElement).value).toBe('LAB');
    expect(plan.getByText('3h30 a week')).toBeTruthy();
    // the five lengths the timetable allows
    expect(within(plan.getByLabelText('Session 1 length')).getAllByRole('option').map(option => option.textContent))
      .toEqual(['1h', '1h30', '2h', '2h30', '3h']);
  });

  it('adds, changes and removes sessions, and saves the plan with the subject', async () => {
    mocks.updateSubject.mockResolvedValue(maths);
    const plan = await openPlan();

    fireEvent.click(plan.getByRole('button', { name: 'Add session' }));
    fireEvent.change(plan.getByLabelText('Session 3 length'), { target: { value: '180' } });
    fireEvent.change(plan.getByLabelText('Session 3 room type'), { target: { value: 'AUDITORIUM' } });
    fireEvent.click(plan.getByRole('button', { name: 'Remove session 1' }));
    expect(plan.getByText('5h a week')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mocks.updateSubject).toHaveBeenCalledWith(1, {
      name: 'Maths', ects: 6,
      weeklySessions: [{ minutes: 120, roomType: 'LAB' }, { minutes: 180, roomType: 'AUDITORIUM' }],
    }));
  });

  it('stops at five sessions and says so', async () => {
    const plan = await openPlan();
    const add = plan.getByRole('button', { name: 'Add session' }) as HTMLButtonElement;

    fireEvent.click(add);
    fireEvent.click(add);
    fireEvent.click(add);

    expect(plan.getAllByRole('button', { name: /^Remove session/ })).toHaveLength(5);
    expect(add.disabled).toBe(true);
    expect(plan.getByText('9h30 a week · 5 sessions, the most a subject can have')).toBeTruthy();
  });

  it('clearing the plan says the subject can\'t be scheduled and saves it empty', async () => {
    mocks.updateSubject.mockResolvedValue({ ...maths, weeklySessions: [] });
    const plan = await openPlan();

    fireEvent.click(plan.getByRole('button', { name: 'Remove session 2' }));
    fireEvent.click(plan.getByRole('button', { name: 'Remove session 1' }));
    expect(plan.getByText("No sessions yet, so this subject can't be scheduled.")).toBeTruthy();
    expect(plan.getByText('0h a week')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(mocks.updateSubject).toHaveBeenCalledWith(1, { name: 'Maths', ects: 6, weeklySessions: [] }));
  });

  it("shows the backend's plan errors in the plan", async () => {
    mocks.updateSubject.mockRejectedValueOnce({ code: 'TOO_MANY_WEEKLY_SESSIONS', params: { max: 5 } });
    const plan = await openPlan();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect((await plan.findByRole('alert')).textContent).toBe('A subject can have at most 5 sessions a week.');

    mocks.updateSubject.mockRejectedValueOnce({ code: 'INVALID_SESSION_LENGTH' });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await plan.findByText('A session lasts 60, 90, 120, 150 or 180 minutes.')).toBeTruthy();
  });
});
