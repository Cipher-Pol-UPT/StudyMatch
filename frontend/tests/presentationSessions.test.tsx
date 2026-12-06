import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { GradeColumn } from '../src/types/grades';
import type { GroupData } from '../src/types/groups';
import type { RoomData } from '../src/types/rooms';
import type { PresentationPlanData, PresentationSlotData, SessionStudentData } from '../src/types/sessions';
import type { SubjectEditionData } from '../src/types/studentDirectory';

const edition: SubjectEditionData = { id: 7, academicYear: 2026, subject: { id: 3, code: 'TST', name: 'Test Subject', ects: 6, category: { id: 1, name: 'Test Category' }, degrees: [], weeklySessions: [] }, teachers: [{ number: 9, name: 'Test Teacher' }], classSections: ['T1'] };
const project: GradeColumn = { id: 2, name: 'Test Project', type: 'PROJECT', weight: 60, groupWork: true, inUse: false };
const exam: GradeColumn = { id: 2, name: 'Test Exam', type: 'EXAM', weight: 40, groupWork: false, inUse: false };
const rooms: RoomData[] = [{ id: 1, code: 'B101', building: 'B', floor: 1, type: 'CLASSROOM', capacity: 30, space: null, active: true }];
const student = (number: number, name: string): SessionStudentData => ({ number, name, classSection: 'T1' });
const members = [[student(50001, 'Test Ana'), student(50002, 'Test Rui')], [student(50003, 'Test Eva')], [student(50004, 'Test Luis')]];
const group = (number: number): GroupData => ({
  id: 100 + number, number, status: 'PUBLISHED', size: members[number - 1].length, sharedLanguages: [],
  members: members[number - 1].map(member => ({ ...member, attendanceApplicable: true, blocked: false })),
  summary: { level: null, attendance: null, personality: null },
});
const slot = (number: number, start: string, end: string): PresentationSlotData => ({
  groupId: 100 + number, groupNumber: number, startsAt: `2027-01-15T${start}:00`, endsAt: `2027-01-15T${end}:00`, students: members[number - 1],
});
const PLAN: PresentationPlanData = { slots: [slot(1, '09:00', '09:20'), slot(2, '09:20', '09:40'), slot(3, '09:40', '10:00')], leftOver: [], skipped: 0 };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const SESSIONS = '/api/subject-editions/7/assignments/2/sessions';

interface Answers { assignment?: GradeColumn; plan?: () => Response; create?: () => Response }

// the assignment, its published groups, the rooms and an empty session list; plan and save are recorded
function backend({ assignment = project, plan = () => reply(PLAN), create = () => reply([{}, {}, {}], 201) }: Answers = {}) {
  const calls: { call: string; body?: unknown }[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const path = new URL(String(input), 'https://test.invalid').pathname;
    const method = init?.method ?? 'GET';
    if (path === '/api/subject-editions/') return reply([edition]);
    if (path === '/api/subject-editions/7/grades') return reply({ assignments: [assignment], students: [], weightsComplete: true });
    if (path === '/api/subject-editions/7/assignments/2/groups') return reply({ draft: [], published: [group(1), group(2), group(3)] });
    if (path === '/api/chats/unread-count') return reply(0);
    if (path === '/api/rooms/') return reply(rooms);
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ call: `${method} ${path}`, body });
    if (method === 'GET' && path === SESSIONS) return reply({ sessions: [], withoutSession: [] });
    if (method === 'POST' && path === `${SESSIONS}/presentations/plan`) return plan();
    if (method === 'POST' && path === `${SESSIONS}/presentations`) return create();
    throw new Error(`Unexpected request: ${method} ${path}`);
  }));
  return calls;
}

function open() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/subject-editions/7/assignments/2/sessions']}><TeacherArea currentUser={{ number: 9, name: 'Test Teacher', institutionalEmail: 'teacher@school.pt', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

// two periods, the room and 20 minutes, then Preview
async function preview() {
  fireEvent.click(await screen.findByRole('button', { name: 'Generate presentations' }, { timeout: 3000 }));
  const form = within(screen.getByRole('dialog'));
  fireEvent.click(form.getByRole('button', { name: 'Add period' }));
  const fill = (label: string, values: string[]) => form.getAllByLabelText(label).forEach((input, index) => fireEvent.change(input, { target: { value: values[index] } }));
  fill('Date', ['2027-01-15', '2027-01-16']);
  fill('Start', ['09:00', '14:00']);
  fill('End', ['10:00', '15:00']);
  fireEvent.change(form.getByLabelText('Room'), { target: { value: '1' } });
  fireEvent.change(form.getByLabelText('Minutes per group'), { target: { value: '20' } });
  fireEvent.click(form.getByRole('button', { name: 'Preview' }));
  return form;
}
const slotTexts = () => within(screen.getByRole('list', { name: 'Presentation slots' })).getAllByRole('listitem')
  .map(item => [item.textContent?.match(/\d\d:\d\d–\d\d:\d\d/)?.[0], item.textContent?.match(/Group \d/)?.[0]]);
const posted = (calls: { call: string; body?: unknown }[], call: string) => calls.filter(item => item.call === call).map(item => item.body);

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('generate presentation sessions (teacher)', () => {
  it('previews a slot per group from the periods, then saves them', async () => {
    const calls = backend();
    open();

    const form = await preview();
    await form.findByRole('list', { name: 'Presentation slots' });
    expect(posted(calls, `POST ${SESSIONS}/presentations/plan`)).toEqual([{
      periods: [{ date: '2027-01-15', start: '09:00', end: '10:00' }, { date: '2027-01-16', start: '14:00', end: '15:00' }], roomId: 1, minutes: 20,
    }]);
    expect(slotTexts()).toEqual([['09:00–09:20', 'Group 1'], ['09:20–09:40', 'Group 2'], ['09:40–10:00', 'Group 3']]);
    expect(form.getByText('Test Ana, Test Rui')).toBeTruthy();
    fireEvent.click(form.getByRole('button', { name: 'Save 3 sessions' }));

    expect(await screen.findByText('3 presentations saved. Their students are told.')).toBeTruthy();
    expect(posted(calls, `POST ${SESSIONS}/presentations`)).toEqual([{ roomId: 1, slots: [
      { groupId: 101, date: '2027-01-15', start: '09:00', end: '09:20' },
      { groupId: 102, date: '2027-01-15', start: '09:20', end: '09:40' },
      { groupId: 103, date: '2027-01-15', start: '09:40', end: '10:00' },
    ] }]);
  });

  it('warns how many groups are left over and which', async () => {
    backend({ plan: () => reply({ slots: [slot(1, '09:00', '09:20')], leftOver: [2, 3], skipped: 1 }) });
    open();

    const form = await preview();
    expect(await form.findByText("2 groups don't fit in these periods: groups 2, 3. Add another period or shorten the slots.")).toBeTruthy();
    expect(form.getByText('1 slot was skipped because something else is in the room then.')).toBeTruthy();
    expect(form.getByRole('button', { name: 'Save 1 session' })).toBeTruthy();
  });

  it('Swap with trades two groups, the times stay', async () => {
    const calls = backend();
    open();

    const form = await preview();
    fireEvent.change(await form.findByLabelText('Swap group 1 with another group'), { target: { value: '103' } });
    expect(slotTexts()).toEqual([['09:00–09:20', 'Group 3'], ['09:20–09:40', 'Group 2'], ['09:40–10:00', 'Group 1']]);
    fireEvent.click(form.getByRole('button', { name: 'Save 3 sessions' }));

    await waitFor(() => expect(posted(calls, `POST ${SESSIONS}/presentations`)).toHaveLength(1));
    const [saved] = posted(calls, `POST ${SESSIONS}/presentations`) as { slots: { groupId: number; start: string }[] }[];
    expect(saved.slots.map(item => [item.groupId, item.start])).toEqual([[103, '09:00'], [102, '09:20'], [101, '09:40']]);
  });

  it('dragging a group to another slot shifts the ones in between', async () => {
    backend();
    open();

    const form = await preview();
    const items = within(await form.findByRole('list', { name: 'Presentation slots' })).getAllByRole('listitem');
    fireEvent.dragStart(items[2]);
    fireEvent.dragOver(items[0]);
    fireEvent.drop(items[0]);

    expect(slotTexts()).toEqual([['09:00–09:20', 'Group 3'], ['09:20–09:40', 'Group 1'], ['09:40–10:00', 'Group 2']]);
  });

  it("shows the backend's error in the form", async () => {
    backend({ plan: () => reply({ code: 'ROOM_TOO_SMALL', params: { room: 'B101', capacity: 30, needed: 40 } }, 409) });
    open();

    const form = await preview();
    expect(await form.findByText(/B101/)).toBeTruthy();
    expect(form.getByRole('button', { name: 'Preview' })).toBeTruthy();
  });

  it('says so when every group already has a session', async () => {
    backend({ plan: () => reply({ slots: [], leftOver: [], skipped: 0 }) });
    open();

    const form = await preview();
    expect(await form.findByText('Every group already has a session.')).toBeTruthy();
    expect((form.getByRole('button', { name: 'Save 0 sessions' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("an assignment that isn't group work has no Generate presentations", async () => {
    backend({ assignment: exam });
    open();

    await screen.findByRole('button', { name: 'Add session' }, { timeout: 3000 });
    expect(screen.queryByRole('button', { name: 'Generate presentations' })).toBeNull();
  });
});
