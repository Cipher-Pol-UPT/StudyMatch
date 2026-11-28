import { cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { forgetConversations } from '../src/pages/chats/conversations';
import { TeacherArea } from '../src/pages/teacher/TeacherArea';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { ChatContactData, MessageData } from '../src/types/chat';

vi.mock('../src/api/chatSocket', () => ({
  isChatSocketConnected: () => false, onChatSocketConnection: () => () => undefined, sendTyping: vi.fn(),
  onChatSocketReconnect: () => () => undefined,
  subscribeToChatEvents: () => () => undefined,
}));

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 15000 });

const me: ChatContactData = { number: 9, name: 'Test Teacher', role: 'TEACHER' };
const ana: ChatContactData = { number: 50001, name: 'Test Ana', role: 'STUDENT' };
const rui: ChatContactData = { number: 50002, name: 'Rui Óscar', role: 'STUDENT' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const message = (changes: Partial<MessageData>): MessageData => ({
  id: 1, chatId: 5, author: ana, text: '', sentAt: new Date().toISOString(), editedAt: null, reply: false, replyTo: null, mentions: [], ...changes,
});

// a group chat (5) with me, Ana and Rui. `send` answers sending a message
function backend(messages: MessageData[] = [], send?: (body: { text: string; mentions?: number[] }) => Response) {
  const sent: { text: string; mentions?: number[] }[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const path = new URL(String(input), 'https://test.invalid').pathname;
    if (path === '/api/chats/5/messages' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      sent.push(body);
      return send ? send(body) : json(message({ id: 2, author: me, text: body.text, mentions: [ana, rui].filter(p => body.mentions?.includes(p.number)) }));
    }
    if (path === '/api/chats/5/members') return json([me, ana, rui]);
    if (path === '/api/chats/5/messages') return json({ messages, reactions: [], hasMore: false, hasNewer: false });
    if (path === '/api/chats/5/read') return new Response(null, { status: 204 });
    if (path === '/api/chats/5/notification-level') return json({ level: 'ALL' });
    if (path === '/api/chats/') return json([{ chatId: 5, name: 'Test Study Group', contact: null, picture: false, pictureUpdatedAt: null, lastMessage: null, unread: 0, assignment: false }]);
    if (path === '/api/chats/unread-count') return json(0);
    if (path === '/api/blocks/') return json([]);
    throw new Error(`Unexpected request: ${path}`);
  }));
  return sent;
}

async function open() {
  render(<StudyMatchProvider><MemoryRouter initialEntries={['/chats/group/5']}><TeacherArea currentUser={{ ...me, institutionalEmail: 'teacher@school.pt', mustChangePassword: false, personalityTestRequired: false }} onLoggedOut={vi.fn()} /></MemoryRouter></StudyMatchProvider>);
  await screen.findByText('3 members');
  return screen.findByRole('combobox', { name: 'Message Test Study Group' });
}
const type = (box: HTMLElement, value: string) => fireEvent.change(box, { target: { value } });
const offered = () => screen.queryByRole('listbox', { name: 'Members to mention' })
  ? within(screen.getByRole('listbox')).getAllByRole('option').map(option => option.querySelector('.sm-mentions__name')?.textContent) : [];

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); forgetConversations(); });

describe('mention someone', () => {
  it('@ offers the other members, filtered as you type, accents and capitals aside', async () => {
    backend();
    const box = await open();

    type(box, 'Hi @');
    expect(offered()).toEqual(['Test Ana', 'Rui Óscar']);
    expect(box.getAttribute('aria-expanded')).toBe('true');

    type(box, 'Hi @osc');
    expect(offered()).toEqual(['Rui Óscar']);

    // in the middle of a word it isn't a mention
    type(box, 'mail@t');
    expect(offered()).toEqual([]);
  });

  it('closes the list when nobody matches, and with Esc', async () => {
    backend();
    const box = await open();
    type(box, '@zz');
    expect(offered()).toEqual([]);
    expect(box.getAttribute('aria-expanded')).toBe('false');

    type(box, '@');
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(offered()).toEqual([]);
  });

  it('picks one with the arrows and Enter, and sends who was picked with the text', async () => {
    const sent = backend();
    const box = await open();

    type(box, 'Thanks @');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(box.getAttribute('aria-activedescendant')).toBe(within(screen.getByRole('listbox')).getAllByRole('option')[1].id);
    fireEvent.keyDown(box, { key: 'Enter' });

    expect((box as HTMLTextAreaElement).value).toBe('Thanks @Rui Óscar ');
    expect(offered()).toEqual([]);
    expect(sent).toEqual([]);

    type(box, 'Thanks @Rui Óscar for the notes');
    fireEvent.keyDown(box, { key: 'Enter' });

    await waitFor(() => expect(sent).toEqual([{ text: 'Thanks @Rui Óscar for the notes', mentions: [50002] }]));
  });

  it('keeps who was picked when you leave the chat and come back, with the draft', async () => {
    const sent = backend();
    let box = await open();
    type(box, '@an');
    fireEvent.mouseDown(screen.getByRole('option', { name: /Test Ana/ }));

    // opening another chat unmounts this one, the draft and who was picked stay with it
    cleanup();
    box = await open();
    expect((box as HTMLTextAreaElement).value).toBe('@Test Ana ');
    type(box, '@Test Ana can you check?');
    fireEvent.keyDown(box, { key: 'Enter' });

    await waitFor(() => expect(sent).toEqual([{ text: '@Test Ana can you check?', mentions: [50001] }]));
  });

  it("doesn't send someone whose name was taken out of the text", async () => {
    const sent = backend();
    const box = await open();
    type(box, '@an');
    fireEvent.mouseDown(screen.getByRole('option', { name: /Test Ana/ }));
    expect((box as HTMLTextAreaElement).value).toBe('@Test Ana ');

    type(box, 'never mind');
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(sent).toEqual([{ text: 'never mind' }]));
  });

  it('marks the names mentioned, and highlights a message that mentions you', async () => {
    backend([
      message({ id: 1, text: 'Can @Test Teacher check this?', mentions: [me] }),
      message({ id: 2, text: 'And @Rui Óscar too', mentions: [rui] }),
      message({ id: 3, text: 'Nobody here, @Test Teacher', mentions: [] }),
    ]);
    await open();

    const mine = (await screen.findByText('@Test Teacher', { selector: '.sm-mention' }));
    expect(mine.classList.contains('sm-mention--me')).toBe(true);
    expect(mine.closest('.sm-msg')!.classList.contains('sm-msg--mentioned')).toBe(true);

    const other = screen.getByText('@Rui Óscar', { selector: '.sm-mention' });
    expect(other.classList.contains('sm-mention--me')).toBe(false);
    expect(other.closest('.sm-msg')!.classList.contains('sm-msg--mentioned')).toBe(false);

    // typed by hand, without picking, it's only text
    const typed = screen.getByText('Nobody here, @Test Teacher');
    expect(typed.querySelector('.sm-mention')).toBeNull();
    expect(typed.closest('.sm-msg')!.classList.contains('sm-msg--mentioned')).toBe(false);
  });

  it("shows the backend's error under the message box", async () => {
    backend([], () => json({ code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'mentions', code: 'SIZE' }] }, 400));
    const box = await open();
    type(box, 'Everyone look');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(box.getAttribute('aria-invalid')).toBe('true');
  });
});
