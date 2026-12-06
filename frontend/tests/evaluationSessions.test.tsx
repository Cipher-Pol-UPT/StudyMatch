import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { GradeColumn } from '../src/types/grades';
import type { RoomData } from '../src/types/rooms';
import type { AssignmentSessionsData, EvaluationSessionData, SessionStudentData } from '../src/types/sessions';
import type { SubjectEditionData } from '../src/types/studentDirectory';
import type { UnavailableSlotData } from '../src/types/unavailability';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'TST', name: 'Test Subject', ects: 6, category: { id: 1, name: 'Test Category' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Test Teacher' }], classSections: ['T1', 'T2'] };
const exam: GradeColumn = { id: 2, name: 'Test Exam', type: 'EXAM', weight: 40, groupWork: false, inUse: false };
const room = (id: number, code: string, capacity: number, active = true): RoomData =>
  ({ id, code, building: 'B', floor: 1, type: 'CLASSROOM', capacity, space: null, active });
const rooms = [room(1, 'B101', 30), room(2, 'B102', 20), room(3, 'B103', 40, false)];
const student = (number: number, name: string, classSection = 'T1'): SessionStudentData => ({ number, name, classSection });
const ana = student(50001, 'Test Ana');
const rui = student(50002, 'Test Rui');
const eva = student(50003, 'Test Eva', 'T2');
const session = (id: number, roomId: number, students: SessionStudentData[], changes: Partial<EvaluationSessionData> = {}): EvaluationSessionData => ({
  id, startsAt: '2027-01-15T09:00:00', endsAt: '2027-01-15T11:00:00', roomId, room: rooms[roomId - 1].code,
  capacity: rooms[roomId - 1].capacity, started: false, students, ...changes,
});
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const SESSIONS = '/api/subject-editions/7/assignments/2/sessions';

interface Answers {
  list?: () => AssignmentSessionsData; check?: () => Response; create?: () => Response; move?: () => Response;
  unavailable?: UnavailableSlotData[];
}

// the assignment from the grade sheet, the active rooms, the teacher's Can't teach slots and the sessions; each call
// the test cares about is recorded
function backend({ list = () => ({ sessions: [], withoutSession: [ana, rui, eva] }), check = () => reply([]), create = () => reply([], 201), move, unavailable = [] }: Answers = {}) {
  const calls: { call: string; body?: unknown }[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const path = new URL(String(input), 'https://test.invalid').pathname;
    const method = init?.method ?? 'GET';
    if (path === '/api/teachers/me/unavailability') return reply(unavailable);
    if (path === '/api/subject-editions/') return reply([edition]);
    if (path === '/api/subject-editions/7/grades') return reply({ assignments: [exam], students: [], weightsComplete: true });
    if (path === '/api/chats/unread-count') return reply(0);
    if (path === '/api/rooms/') return reply(rooms);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ call: `${method} ${path}`, body });
    if (method === 'GET' && path === SESSIONS) return reply(list());
    if (method === 'POST' && path === `${SESSIONS}/check`) return check();
    if (method === 'POST' && path === SESSIONS) return create();
    if (method === 'PUT' && path.startsWith(`${SESSIONS}/students/`) && move) return move();
    throw new Error(`Unexpected request: ${method} ${path}`);
  }));
  return calls;
}

function open(path = '/subject-editions/7/assignments/2/sessions') {
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><TeacherArea currentUser={{ number: 9, name: 'Test Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

async function fillForm(roomCodes: string[], who: string[]) {
  fireEvent.click(await screen.findByRole('button', { name: 'Add session' }, { timeout: 3000 }));
  const form = within(screen.getByRole('dialog'));
  fireEvent.change(form.getByLabelText('Date'), { target: { value: '2027-01-15' } });
  fireEvent.change(form.getByLabelText('Start'), { target: { value: '09:00' } });
  fireEvent.change(form.getByLabelText('End'), { target: { value: '11:00' } });
  for (const code of roomCodes) fireEvent.click(form.getByLabelText(new RegExp(`^${code}`)));
  for (const name of who) fireEvent.click(form.getByLabelText(name));
  return form;
}
const posted = (calls: { call: string; body?: unknown }[], call: string) => calls.filter(item => item.call === call).map(item => item.body);

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('schedule evaluation sessions (teacher)', () => {
  it('every assignment has a Sessions link', async () => {
    backend();
    open('/subject-editions/7/assignments');

    const link = await screen.findByRole('link', { name: 'Sessions of Test Exam' }, { timeout: 3000 });
    expect(link.getAttribute('href')).toBe('/subject-editions/7/assignments/2/sessions');
  });

  it('lists the sessions and highlights the students who still have none', async () => {
    backend({ list: () => ({ sessions: [session(11, 1, [ana, rui])], withoutSession: [eva] }) });
    open();

    expect(await screen.findByText('1 student without a session', {}, { timeout: 3000 })).toBeTruthy();
    expect(screen.getByText('Test Eva (50003) · T2')).toBeTruthy();
    const row = within(screen.getByRole('table', { name: 'Sessions' })).getAllByRole('row')[1];
    expect(row.textContent).toContain('09:00–11:00');
    expect(row.textContent).toContain('B101');
    expect(row.textContent).toContain('2 of 30');
  });

  it('adds a session in one room, after checking the lessons, and shows it', async () => {
    let round = 0;
    const calls = backend({ list: () => round++ === 0 ? { sessions: [], withoutSession: [ana, rui] } : { sessions: [session(11, 1, [ana, rui])], withoutSession: [] } });
    open();
    const form = await fillForm(['B101'], ['Class T1']);
    // an inactive room can't be picked
    expect(form.queryByLabelText(/^B103/)).toBeNull();

    fireEvent.click(form.getByRole('button', { name: 'Save session' }));

    expect(await screen.findByText('Session saved. Its students are told.')).toBeTruthy();
    const body = { date: '2027-01-15', start: '09:00', end: '11:00', roomIds: [1], classSections: ['T1'], groupIds: [], studentNumbers: [] };
    expect(posted(calls, `POST ${SESSIONS}/check`)).toEqual([body]);
    expect(posted(calls, `POST ${SESSIONS}`)).toEqual([body]);
    expect(await screen.findByText('2 of 30')).toBeTruthy();
    expect(screen.queryByText(/without a session/)).toBeNull();
  });

  it('splits the students across several rooms', async () => {
    const calls = backend();
    open();
    const form = await fillForm(['B101', 'B102'], ['Class T1', 'Class T2']);

    expect(form.getByText('The students are split across the rooms by student number. Together they hold 50.')).toBeTruthy();
    fireEvent.click(form.getByRole('button', { name: 'Save session' }));

    await waitFor(() => expect(posted(calls, `POST ${SESSIONS}`)).toHaveLength(1));
    expect(posted(calls, `POST ${SESSIONS}`)[0]).toMatchObject({ roomIds: [1, 2], classSections: ['T1', 'T2'] });
  });

  it('a room clash shows in the form and nothing is added', async () => {
    backend({ create: () => reply({ code: 'ROOM_TAKEN', params: { room: 'B101' } }, 409) });
    open();
    const form = await fillForm(['B101'], ['Test Ana (50001) · T1']);

    fireEvent.click(form.getByRole('button', { name: 'Save session' }));

    expect(await form.findByText('Room B101 already has a lesson or another session at that time.')).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.queryByText('Session saved. Its students are told.')).toBeNull();
  });

  it('warns about the lessons it overlaps, and saves only when the teacher says so', async () => {
    const overlap = { number: 50001, name: 'Test Ana', subject: 'Other Subject', classSection: 'T1', startsAt: '2027-01-15T10:00:00', endsAt: '2027-01-15T11:30:00' };
    const calls = backend({ check: () => reply([overlap]) });
    open();
    const form = await fillForm(['B101'], ['Class T1']);

    fireEvent.click(form.getByRole('button', { name: 'Save session' }));

    expect(await form.findByText('1 student has a lesson at that time:')).toBeTruthy();
    expect(form.getByText('Test Ana (50001), Other Subject class T1, 10:00–11:30')).toBeTruthy();
    expect(posted(calls, `POST ${SESSIONS}`)).toEqual([]);

    fireEvent.click(form.getByRole('button', { name: 'Save anyway' }));

    expect(await screen.findByText('Session saved. Its students are told.')).toBeTruthy();
    expect(posted(calls, `POST ${SESSIONS}/check`)).toHaveLength(1);
    expect(posted(calls, `POST ${SESSIONS}`)).toHaveLength(1);
  });

  it('keeps the buttons in the sticky dialog row before and after the warning', async () => {
    const overlap = { number: 50001, name: 'Test Ana', subject: 'Other Subject', classSection: 'T1', startsAt: '2027-01-15T10:00:00', endsAt: '2027-01-15T11:30:00' };
    backend({ check: () => reply([overlap]) });
    open();
    const form = await fillForm(['B101'], ['Class T1']);
    const save = form.getByRole('button', { name: 'Save session' });

    expect(save.closest('.sm-dialog__actions')).toBeTruthy();
    fireEvent.click(save);
    await form.findByText('1 student has a lesson at that time:');

    expect(form.getByRole('button', { name: 'Save anyway' }).closest('.sm-dialog__actions')).toBeTruthy();
  });

  it('the times are only the hours and half hours from 8:00 to 20:00 (#663)', async () => {
    backend();
    open();
    const form = await fillForm(['B101'], ['Class T1']);

    const starts = Array.from((form.getByLabelText('Start') as HTMLSelectElement).options).map(option => option.value).filter(Boolean);
    const ends = Array.from((form.getByLabelText('End') as HTMLSelectElement).options).map(option => option.value).filter(Boolean);
    expect(starts[0]).toBe('08:00');
    expect(starts.at(-1)).toBe('19:30');
    expect(ends[0]).toBe('08:30');
    expect(ends.at(-1)).toBe('20:00');
    expect(starts.every(time => time.endsWith(':00') || time.endsWith(':30'))).toBe(true);
  });

  it('a weekend is refused before anything is sent, with the backend message (#663)', async () => {
    const calls = backend();
    open();
    const form = await fillForm(['B101'], ['Class T1']);
    fireEvent.change(form.getByLabelText('Date'), { target: { value: '2027-01-16' } });

    fireEvent.click(form.getByRole('button', { name: 'Save session' }));

    expect(await form.findByText(i18n.t('errors.SESSION_OUTSIDE_HOURS'))).toBeTruthy();
    expect(posted(calls, `POST ${SESSIONS}/check`)).toEqual([]);
    expect(posted(calls, `POST ${SESSIONS}`)).toEqual([]);
  });

  it("marks the teacher's Can't teach slots on that day and refuses a session over one before sending (#663)", async () => {
    // 2027-01-15 is a Friday
    const calls = backend({ unavailable: [{ day: 'FRIDAY', start: '10:00' }, { day: 'MONDAY', start: '09:00' }] });
    open();
    const form = await fillForm(['B101'], ['Class T1']);

    expect(await form.findByText("You marked 10:00 on this day as times you can't teach.")).toBeTruthy();
    expect(within(form.getByLabelText('Start')).getByRole('option', { name: "10:00 · can't teach" })).toBeTruthy();
    expect(within(form.getByLabelText('Start')).getByRole('option', { name: '09:00' })).toBeTruthy();
    fireEvent.click(form.getByRole('button', { name: 'Save session' }));

    expect(await form.findByText(i18n.t('errors.TEACHER_UNAVAILABLE', { start: '10:00' }))).toBeTruthy();
    expect(posted(calls, `POST ${SESSIONS}`)).toEqual([]);
  });

  it('changing the form after the warning checks again', async () => {
    const overlap = { number: 50001, name: 'Test Ana', subject: 'Other Subject', classSection: 'T1', startsAt: '2027-01-15T10:00:00', endsAt: '2027-01-15T11:30:00' };
    backend({ check: () => reply([overlap]) });
    open();
    const form = await fillForm(['B101'], ['Class T1']);
    fireEvent.click(form.getByRole('button', { name: 'Save session' }));
    await form.findByText('1 student has a lesson at that time:');

    fireEvent.change(form.getByLabelText('Start'), { target: { value: '08:00' } });

    expect(form.queryByText('1 student has a lesson at that time:')).toBeNull();
    expect(form.getByRole('button', { name: 'Save session' })).toBeTruthy();
  });

  it('moves a student to another session', async () => {
    const before = { sessions: [session(11, 1, [ana, rui]), session(12, 2, [eva], { startsAt: '2027-01-15T14:00:00', endsAt: '2027-01-15T16:00:00' })], withoutSession: [] };
    const after = { sessions: [session(11, 1, [rui]), session(12, 2, [ana, eva], { startsAt: '2027-01-15T14:00:00', endsAt: '2027-01-15T16:00:00' })], withoutSession: [] };
    const calls = backend({ list: () => before, move: () => reply(after) });
    open();

    fireEvent.click(await screen.findByRole('button', { name: /Open the session on .* 09:00–11:00 in B101/ }, { timeout: 3000 }));
    const dialog = within(screen.getByRole('dialog'));
    const select = dialog.getByLabelText('Move Test Ana to another session') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: '12' } });

    expect(await screen.findByText("Test Ana moved. They're told.")).toBeTruthy();
    expect(calls.filter(item => item.call.startsWith('PUT'))).toEqual([{ call: `PUT ${SESSIONS}/students/50001`, body: { sessionId: 12 } }]);
    expect(dialog.queryByText('Test Ana (50001) · T1')).toBeNull();
  });

  it('gives a student without a session one', async () => {
    const calls = backend({
      list: () => ({ sessions: [session(11, 1, [ana])], withoutSession: [rui] }),
      move: () => reply({ sessions: [session(11, 1, [ana, rui])], withoutSession: [] }),
    });
    open();

    fireEvent.change(await screen.findByLabelText('Add Test Rui to a session', {}, { timeout: 3000 }), { target: { value: '11' } });

    expect(await screen.findByText("Test Rui moved. They're told.")).toBeTruthy();
    expect(calls.filter(item => item.call.startsWith('PUT'))).toEqual([{ call: `PUT ${SESSIONS}/students/50002`, body: { sessionId: 11 } }]);
    expect(screen.queryByText(/without a session/)).toBeNull();
  });

  it('a started session has no Move to', async () => {
    backend({ list: () => ({ sessions: [session(11, 1, [ana], { started: true }), session(12, 2, [rui])], withoutSession: [] }) });
    open();

    expect(await screen.findByText('Started', {}, { timeout: 3000 })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /in B101/ }));

    expect(within(screen.getByRole('dialog')).queryByRole('combobox')).toBeNull();
  });
});
