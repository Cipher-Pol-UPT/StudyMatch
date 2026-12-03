import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { forgetConversations } from '../src/pages/chats/conversations';
import { toProfileView } from '../src/pages/profile/toProfileView';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { DeveloperBadge, ProfileHeader, StudyMatchProvider } from '../src/studymatch-ui';
import type { ChatContactData, ChatSummaryData, MessageData } from '../src/types/chat';
import type { StudentProfileData } from '../src/types/studentProfile';

vi.mock('../src/api/chatSocket', () => ({
  onChatSocketReconnect: () => () => undefined, isChatSocketConnected: () => false, onChatSocketConnection: () => () => undefined,
  sendTyping: vi.fn(), connectChatSocket: vi.fn(), disconnectChatSocket: vi.fn(async () => {}), subscribeToChatEvents: () => () => undefined,
}));

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 15000 });

const badge = 'Developer of StudyMatch';
const me: ChatContactData = { number: 9, name: 'Test Teacher', role: 'TEACHER' };
const dev: ChatContactData = { number: 50003, name: 'Test Dev', role: 'STUDENT', developer: true };
const ana: ChatContactData = { number: 50001, name: 'Test Ana', role: 'STUDENT', developer: false };
const json = (body: unknown) => new Response(JSON.stringify(body));
const message = (id: number, chatId: number, author: ChatContactData, text: string): MessageData =>
  ({ id, chatId, author, text, sentAt: '2026-12-03T10:00:00', editedAt: null, reply: false, replyTo: null });
const dm = (chatId: number, contact: ChatContactData): ChatSummaryData =>
  ({ chatId, name: contact.name, contact, picture: false, pictureUpdatedAt: null, lastMessage: null, unread: 0, assignment: false });
const group: ChatSummaryData = { chatId: 5, name: 'Test Study Group', contact: null, picture: false, pictureUpdatedAt: null, lastMessage: null, unread: 0, assignment: false };

// a DM with the developer (chat 1), one with Ana (chat 2), a group with both (chat 5), and whoever is blocked
function backend(blocked: ChatContactData[] = []) {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async input => {
    const url = new URL(String(input), 'https://test.invalid');
    if (url.pathname === '/api/chats/') return json([dm(1, dev), dm(2, ana), group]);
    if (url.pathname === '/api/chats/unread-count') return json(0);
    if (url.pathname === '/api/blocks/') return json(blocked);
    if (url.pathname === `/api/chats/direct/${dev.number}`) return json({ chatId: 1, contact: dev, blocked: false });
    if (url.pathname === '/api/chats/1/messages') return json({ messages: [message(10, 1, dev, 'Hi')], reactions: [], hasMore: false, hasNewer: false });
    if (url.pathname === '/api/chats/5/members') return json([me, dev, ana]);
    if (url.pathname === '/api/chats/5/messages') {
      return json({ messages: [message(50, 5, dev, 'From the dev'), message(51, 5, ana, 'From Ana')], reactions: [], hasMore: false, hasNewer: false });
    }
    if (/^\/api\/chats\/\d+\/read$/.test(url.pathname)) return new Response(null, { status: 204 });
    throw new Error(`Unexpected request: ${url.pathname}`);
  }));
}
const open = (path: string) => render(<StudyMatchProvider><MemoryRouter initialEntries={[path]}><TeacherArea currentUser={{ ...me, institutionalEmail: 'teacher@school.pt', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
const wrap = (node: React.ReactNode) => render(<StudyMatchProvider>{node}</StudyMatchProvider>);

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); forgetConversations(); });

describe('developer badge (#546)', () => {
  it('says what it means in its tooltip and to screen readers, and the word only where there is room', () => {
    wrap(<><DeveloperBadge /><DeveloperBadge withLabel /></>);

    const [small, labelled] = screen.getAllByRole('img', { name: badge });
    expect(small.getAttribute('title')).toBe(badge);
    expect(small.textContent).toBe('');
    expect(labelled.textContent).toBe('Developer');
  });

  it('is in Portuguese too', async () => {
    await i18n.changeLanguage('pt');
    wrap(<DeveloperBadge withLabel />);

    expect(screen.getByRole('img', { name: 'Programador do StudyMatch' }).textContent).toBe('Programador');
  });

  it("comes with a student's profile and shows on it, and not on anyone else's", () => {
    const profile = (developer: boolean): StudentProfileData => ({
      number: 50003, name: 'Test Dev', developer, banner: null, pfp: null, aboutMe: null, skills: [], interests: [], languages: [],
      tutorBadges: [], achievements: [], privateProfile: null,
    });
    expect(toProfileView(profile(true)).developer).toBe(true);

    wrap(<ProfileHeader profile={toProfileView(profile(true))} viewer={{ showPrivate: false, canEdit: false }} />);
    expect(within(screen.getByRole('heading', { name: /Test Dev/ })).getByRole('img', { name: badge })).toBeTruthy();
    cleanup();

    wrap(<ProfileHeader profile={toProfileView(profile(false))} viewer={{ showPrivate: false, canEdit: false }} />);
    expect(screen.queryByRole('img', { name: badge })).toBeNull();
  });

  it('marks a developer in the chat list, and no one else', async () => {
    backend();
    open('/chats');

    const rows = within(await screen.findByRole('list', { name: 'Chats' })).getAllByRole('link');

    expect(within(rows[0]).getByRole('img', { name: badge })).toBeTruthy();
    expect(within(rows[1]).queryByRole('img', { name: badge })).toBeNull();
  });

  it("is in a DM's header with a developer", async () => {
    backend();
    open(`/chats/direct/${dev.number}`);

    const head = await screen.findByRole('heading', { name: /Test Dev/, level: 2 });

    expect(within(head).getByRole('img', { name: badge })).toBeTruthy();
  });

  it("is beside a developer's name on their messages in a group, and not beside anyone else's", async () => {
    backend();
    open('/chats/group/5');

    await screen.findByText('From Ana');

    const authors = [...document.querySelectorAll('.sm-msg b')].filter(author => !author.closest('.sm-msg__quote'));
    expect(authors.map(author => [author.textContent, !!author.querySelector('[role="img"]')])).toEqual([['Test Dev', true], ['Test Ana', false]]);
  });

  it("is beside a developer in the group's members", async () => {
    backend();
    open('/chats/group/5');
    fireEvent.click(await screen.findByRole('button', { name: 'Chat options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Members' }));

    const dialog = within(await screen.findByRole('dialog', { name: 'People in Test Study Group' }));
    const rows = await dialog.findAllByRole('listitem');

    expect(rows.map(row => !!within(row).queryByRole('img', { name: badge }))).toEqual([false, true, false]);
  });

  it('is beside a developer in the blocked list', async () => {
    backend([dev, ana]);
    open('/chats/blocked');

    const list = within(await screen.findByRole('list', { name: 'Blocked users' }));
    const rows = list.getAllByRole('listitem');

    expect(rows.map(row => !!within(row).queryByRole('img', { name: badge }))).toEqual([true, false]);
  });
});
