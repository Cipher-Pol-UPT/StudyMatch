import { cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getNotifications, getUnreadNotifications, markNotificationRead } from '../src/api/notifications';
import i18n from '../src/i18n';
import { forgetConversations } from '../src/pages/chats/conversations';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { ChatContactData, ChatSummaryData } from '../src/types/chat';
import type { NotificationData } from '../src/types/notifications';

vi.mock('../src/api/chatSocket', () => ({ onChatSocketReconnect: () => () => undefined,
  isChatSocketConnected: () => false, onChatSocketConnection: () => () => undefined, sendTyping: vi.fn(),
  subscribeToChatEvents: () => () => undefined,
}));

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 15000 });

const me: ChatContactData = { number: 9, name: 'Test Teacher', role: 'TEACHER' };
const ana: ChatContactData = { number: 50001, name: 'Test Ana', role: 'STUDENT' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const empty = { messages: [], reactions: [], hasMore: false, hasNewer: false };
const groupChat: ChatSummaryData = { chatId: 5, name: 'Test Study Group', contact: null, picture: false, pictureUpdatedAt: null,
  lastMessage: null, unread: 0, assignment: false };
const direct: ChatSummaryData = { ...groupChat, chatId: 7, name: ana.name, contact: ana };

interface Call { method: string; path: string; body?: unknown }

// a group chat (5) and a DM with Ana (7). `level` is the group chat's, its own unless `follows` says it's the chat
// level from the preferences, `defaultLevel` that chat level, and `change` answers changing it
function backend({ level = 'ALL', follows = false, defaultLevel = 'ALL', change }:
  { level?: string; follows?: boolean; defaultLevel?: string; change?: () => Response } = {}) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    const method = init?.method ?? 'GET';
    calls.push({ method, path: url.pathname, body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined });
    if (url.pathname === '/api/chats/5/notification-level') {
      return method === 'PUT' ? change?.() ?? new Response(null, { status: 204 }) : json({ level, followsDefault: follows, defaultLevel });
    }
    if (url.pathname === '/api/chats/7/notification-level') return json({ level: 'ALL', followsDefault: true, defaultLevel: 'ALL' });
    if (url.pathname === '/api/chats/5/members') return json([me, ana]);
    if (/^\/api\/chats\/[57]\/messages$/.test(url.pathname)) return json(empty);
    if (/^\/api\/chats\/[57]\/read$/.test(url.pathname)) return new Response(null, { status: 204 });
    if (url.pathname === `/api/chats/direct/${ana.number}`) return json({ chatId: 7, contact: ana, blocked: false });
    if (url.pathname === '/api/chats/') return json([groupChat, direct]);
    if (url.pathname === '/api/chats/unread-count') return json(0);
    if (url.pathname === '/api/blocks/') return json([]);
    throw new Error(`Unexpected request: ${method} ${url.pathname}`);
  }));
  return calls;
}

function open(path: string) {
  render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><TeacherArea currentUser={{ ...me, institutionalEmail: 'teacher@school.pt', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
}

async function openMenu() {
  await screen.findByText('2 members');
  fireEvent.click(await screen.findByRole('button', { name: 'Chat options' }));
  await screen.findByRole('menuitemradio', { name: 'All messages' });
}
const ticked = () => screen.getAllByRole('menuitemradio').filter(item => item.getAttribute('aria-checked') === 'true').map(item => item.textContent);
const changes = (calls: Call[]) => calls.filter(call => call.method === 'PUT' && call.path.endsWith('/notification-level'));

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); forgetConversations(); vi.mocked(markNotificationRead).mockClear(); });

describe('chat notifications', () => {
  it("the chat's menu ticks the current level and changes it", async () => {
    const calls = backend({ level: 'NONE' });
    open('/chats/group/5');
    await openMenu();
    expect(screen.getAllByRole('menuitemradio').map(item => item.textContent))
      .toEqual(['Default (All messages)', 'All messages', 'Only @mentions', 'Nothing']);
    expect(ticked()).toEqual(['Nothing']);

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Only @mentions' }));

    expect(await screen.findByText("You'll only be notified when someone mentions you.")).toBeTruthy();
    expect(changes(calls)).toEqual([{ method: 'PUT', path: '/api/chats/5/notification-level', body: { level: 'MENTIONS' } }]);
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    await waitFor(() => expect(ticked()).toEqual(['Only @mentions']));
  });

  it('a chat without a level of its own ticks Default, named after the chat level, and picking that level gives it its own', async () => {
    const calls = backend({ level: 'MENTIONS', follows: true, defaultLevel: 'MENTIONS' });
    open('/chats/group/5');
    await openMenu();
    expect(ticked()).toEqual(['Default (Only @mentions)']);

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Only @mentions' }));

    expect(await screen.findByText("You'll only be notified when someone mentions you.")).toBeTruthy();
    expect(changes(calls)).toEqual([{ method: 'PUT', path: '/api/chats/5/notification-level', body: { level: 'MENTIONS' } }]);
  });

  it('Default takes a chat back to following the preferences', async () => {
    const calls = backend({ level: 'NONE' });
    open('/chats/group/5');
    await openMenu();

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Default (All messages)' }));

    expect(await screen.findByText('This chat follows your notification preferences: All messages.')).toBeTruthy();
    expect(changes(calls)).toEqual([{ method: 'PUT', path: '/api/chats/5/notification-level', body: { level: null } }]);
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    await waitFor(() => expect(ticked()).toEqual(['Default (All messages)']));
  });

  it('picking the current level sends nothing', async () => {
    const calls = backend();
    open('/chats/group/5');
    await openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'All messages' }));
    expect(changes(calls)).toEqual([]);
  });

  it("goes back to the level it had and shows the backend's error when the change fails", async () => {
    backend({ change: () => json({ code: 'NOT_FOUND' }, 404) });
    open('/chats/group/5');
    await openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Nothing' }));

    expect(await screen.findByText(i18n.t('errors.NOT_FOUND'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chat options' }));
    await waitFor(() => expect(ticked()).toEqual(['All messages']));
  });

  it('a chat notification opens that chat, which reads it', async () => {
    const messages: NotificationData = { id: 31, type: 'CHAT_MESSAGES', params: { chat: ana.name, count: 3, mentions: 0 },
      target: 'CHAT', targetId: 7, createdAt: new Date().toISOString(), read: false };
    vi.mocked(getNotifications).mockResolvedValue({ content: [messages], page: 0, size: 20, totalElements: 1, totalPages: 1 });
    vi.mocked(getUnreadNotifications).mockResolvedValue(1);
    const calls = backend();
    open('/notifications');

    fireEvent.click(await screen.findByRole('button', { name: /3 new messages in Test Ana/ }));

    expect(markNotificationRead).toHaveBeenCalledWith(31);
    await waitFor(() => expect(calls).toContainEqual({ method: 'PUT', path: '/api/chats/7/read', body: undefined }));
    expect((await screen.findAllByRole('heading', { name: 'Test Ana' })).length).toBeGreaterThan(0);
  });

  it("a chat that's gone opens the list", async () => {
    const calls = backend();
    open('/chats/open/99');
    expect(await screen.findByRole('link', { name: /Test Study Group/ })).toBeTruthy();
    await waitFor(() => expect(calls.some(call => call.path === '/api/chats/')).toBe(true));
    // no chat opened, not even one saying it wasn't found
    await new Promise(resolve => setTimeout(resolve, 300));
    expect(screen.queryByRole('link', { name: 'Back to chats' })).toBeNull();
    expect(calls.filter(call => /^\/api\/chats\/\d+\//.test(call.path))).toEqual([]);
  });
});
