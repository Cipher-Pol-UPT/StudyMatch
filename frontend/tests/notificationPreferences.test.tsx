import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { NotificationPreferencesDialog } from '../src/pages/notifications/NotificationPreferencesDialog';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { PreferencesData } from '../src/types/preferences';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const student: PreferencesData = {
  categories: ['GRADES', 'ATTENDANCE', 'SCHEDULE', 'STUDY_ROOMS', 'GROUPS', 'ACHIEVEMENTS', 'MISSIONS'].map(category =>
    ({ category: category as PreferencesData['categories'][number]['category'], on: true })),
  chatLevel: 'ALL',
  studyRoomSuggestions: true,
};
const teacher: PreferencesData = { categories: [{ category: 'SCHEDULE', on: true }], chatLevel: 'ALL', studyRoomSuggestions: null };

interface Call { method: string; path: string; body?: unknown }

// `preferences` answers the GET, `change` every PUT (204 unless it says otherwise)
function backend(preferences: PreferencesData | (() => Response), change?: () => Response | Promise<Response>) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    const method = init?.method ?? 'GET';
    calls.push({ method, path: url.pathname, body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined });
    if (url.pathname === '/api/users/me/preferences' && method === 'GET') {
      return typeof preferences === 'function' ? preferences() : json(preferences);
    }
    if (url.pathname.startsWith('/api/users/me/preferences/') && method === 'PUT') {
      return change ? change() : new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected request: ${method} ${url.pathname}`);
  }));
  return calls;
}

const changes = (calls: Call[]) => calls.filter(call => call.method === 'PUT');
const toggle = (name: string) => screen.getByRole('switch', { name });

function open() {
  render(<StudyMatchProvider><NotificationPreferencesDialog open onClose={vi.fn()} /></StudyMatchProvider>);
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('notification preferences', () => {
  it("a student sees every category on, chats on All messages and StudyRoom suggestions", async () => {
    backend(student);
    open();
    await screen.findByRole('switch', { name: 'Grades' });
    expect(screen.getAllByRole('switch').map(item => item.getAttribute('aria-label')))
      .toEqual(['Grades', 'Attendance warnings', 'Schedule', 'StudyRooms', 'Groups', 'Achievements', 'Missions', 'StudyRoom suggestions']);
    expect(screen.getAllByRole('switch').every(item => item.getAttribute('aria-checked') === 'true')).toBe(true);
    expect((screen.getByLabelText('Chats') as HTMLSelectElement).value).toBe('ALL');
    expect(screen.getByText(/always arrive/)).toBeTruthy();
  });

  it('a teacher only has the schedule, and no StudyRoom suggestions', async () => {
    backend(teacher);
    open();
    await screen.findByRole('switch', { name: 'Schedule' });
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    expect(screen.queryByText('StudyRoom suggestions')).toBeNull();
  });

  it('turning a category off saves it, and on again too', async () => {
    const calls = backend(student);
    open();
    fireEvent.click(await screen.findByRole('switch', { name: 'Grades' }));

    expect(toggle('Grades').getAttribute('aria-checked')).toBe('false');
    expect(await screen.findByText('Preference saved.')).toBeTruthy();
    await waitFor(() => expect((toggle('Grades') as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(toggle('Grades'));

    await waitFor(() => expect(changes(calls)).toHaveLength(2));
    expect(changes(calls)).toEqual([
      { method: 'PUT', path: '/api/users/me/preferences/notifications/GRADES', body: { on: false } },
      { method: 'PUT', path: '/api/users/me/preferences/notifications/GRADES', body: { on: true } },
    ]);
    expect(toggle('Grades').getAttribute('aria-checked')).toBe('true');
  });

  it('the switch is disabled until the answer comes', async () => {
    let answer: (response: Response) => void = () => undefined;
    backend(student, () => new Promise(resolve => { answer = resolve; }));
    open();
    fireEvent.click(await screen.findByRole('switch', { name: 'Schedule' }));

    expect((toggle('Schedule') as HTMLButtonElement).disabled).toBe(true);
    expect((toggle('Grades') as HTMLButtonElement).disabled).toBe(false);
    answer(new Response(null, { status: 204 }));
    await waitFor(() => expect((toggle('Schedule') as HTMLButtonElement).disabled).toBe(false));
  });

  it('changing the chat level saves it', async () => {
    const calls = backend(student);
    open();
    await screen.findByRole('switch', { name: 'Grades' });

    fireEvent.change(screen.getByLabelText('Chats'), { target: { value: 'MENTIONS' } });

    expect(await screen.findByText('Preference saved.')).toBeTruthy();
    expect(changes(calls)).toEqual([{ method: 'PUT', path: '/api/users/me/preferences/chat-level', body: { level: 'MENTIONS' } }]);
    expect((screen.getByLabelText('Chats') as HTMLSelectElement).value).toBe('MENTIONS');
  });

  it('turning StudyRoom suggestions off saves it', async () => {
    const calls = backend(student);
    open();
    fireEvent.click(await screen.findByRole('switch', { name: 'StudyRoom suggestions' }));

    await waitFor(() => expect(changes(calls)).toEqual([
      { method: 'PUT', path: '/api/users/me/preferences/study-room-suggestions', body: { on: false } },
    ]));
  });

  it("a failed save puts the switch back and shows the backend's error", async () => {
    backend(student, () => json({ code: 'PREFERENCE_NOT_FOR_ROLE' }, 403));
    open();
    fireEvent.click(await screen.findByRole('switch', { name: 'Groups' }));

    expect(await screen.findByText(i18n.t('errors.PREFERENCE_NOT_FOR_ROLE'))).toBeTruthy();
    expect(toggle('Groups').getAttribute('aria-checked')).toBe('true');
  });

  it('a failed load can be tried again', async () => {
    let failed = false;
    backend(() => {
      if (failed) return json(student);
      failed = true;
      return json({ code: 'NOT_FOUND' }, 404);
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('switch', { name: 'Grades' })).toBeTruthy();
  });
});
