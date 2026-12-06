import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import i18n from '../src/i18n';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { Role } from '../src/types/enums';
import { connectChatSocket, disconnectChatSocket } from '../src/api/chatSocket';

vi.mock('../src/api/chatSocket', () => ({ onChatSocketReconnect: () => () => undefined,
  // the connection is down, so nobody shows as online
  isChatSocketConnected: () => false, onChatSocketConnection: () => () => undefined, sendTyping: vi.fn(), connectChatSocket: vi.fn(), disconnectChatSocket: vi.fn(async () => {}), subscribeToChatEvents: vi.fn(() => () => undefined) }));

const base: CurrentUser = { number: 50001, name: 'Alex Silva', institutionalEmail: 'alex@school.pt', role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false };
const profile = { number: 50001, name: 'Alex Silva', banner: null, pfp: null, aboutMe: null, skills: [], interests: [], languages: [], tutorBadges: [], achievements: [], privateProfile: null };
const workspaces = [
  { role: 'ADMIN' as const, title: 'Administrator workspace', links: ['Create account', 'Accounts'] },
  { role: 'STAFF' as const, title: 'Staff workspace', links: ['Students', 'Register student', 'Enrolments', 'Analytics'] },
  { role: 'TEACHER' as const, title: 'Teacher workspace', links: ['Students', 'Assignments', 'Grades', 'Tutor applications'] },
];

function backend(user: CurrentUser | null, loginUser = user, logoutFails = false) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url === '/api/users/me') return new Response(JSON.stringify(user ?? { code: 'UNAUTHENTICATED' }), { status: user ? 200 : 401 });
    if (url === '/api/users/login') return new Response(JSON.stringify(loginUser), { status: 200 });
    if (url === '/api/users/logout') {
      if (logoutFails) throw new Error('Offline');
      return new Response(null, { status: 204 });
    }
    if (url === '/api/students/me/profile') return new Response(JSON.stringify(profile), { status: 200 });
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function start() { render(<StudyMatchProvider><App /></StudyMatchProvider>); }

beforeEach(async () => {
  await i18n.changeLanguage('en');
  window.history.replaceState({}, '', '/');
  document.cookie = 'XSRF-TOKEN=test-token';
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); window.history.replaceState({}, '', '/'); });

describe('role areas', () => {
  it.each(workspaces)('restores $role into its own home and menu', async ({ role, title, links }) => {
    const fetchMock = backend({ ...base, role });
    start();
    expect(await screen.findByText(title, { selector: 'p' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Hello, Alex Silva.' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    for (const name of links) expect(screen.getByRole('link', { name })).toBeTruthy();
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/students/me/profile'))).toBe(false);
    expect(screen.queryByRole('link', { name: 'StudyRooms' })).toBeNull();
  });

  it.each(workspaces)('opens the $role home after logging in', async ({ role, title }) => {
    backend(null, { ...base, role });
    start();
    const header = await screen.findByRole('banner');
    fireEvent.click(within(header).getByRole('link', { name: 'Log in' }));
    await screen.findByRole('button', { name: 'Log in' });
    fireEvent.change(screen.getByLabelText('Institutional email'), { target: { value: base.institutionalEmail } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Test1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText(title, { selector: 'p' })).toBeTruthy();
    expect(window.location.pathname).toBe('/');
  });

  // every menu item opens a real page, so nothing sits under Coming soon (#514)
  it.each(workspaces)('has nothing under coming soon for $role', async ({ role, title }) => {
    backend({ ...base, role });
    start();
    await screen.findByText(title, { selector: 'p' });
    expect(screen.queryByText('Coming soon')).toBeNull();
    expect(document.querySelector('.sm-nav-item--muted')).toBeNull();
  });

  it('no longer has a placeholder page for student classes', async () => {
    window.history.replaceState({}, '', '/student-classes');
    backend({ ...base, role: 'STAFF' });
    start();
    expect(await screen.findByRole('heading', { name: '404 · Page not found' })).toBeTruthy();
    expect(screen.queryByText(i18n.t('placeholder.comingSoon'))).toBeNull();
  });

  it.each(['ADMIN', 'TEACHER', 'STUDENT'] as Role[])('does not open staff routes for %s', async role => {
    window.history.replaceState({}, '', '/students/50002');
    const fetchMock = backend({ ...base, role });
    start();
    expect(await screen.findByRole('heading', { name: '404 · Page not found' })).toBeTruthy();
    expect(window.location.pathname).toBe('/students/50002');
    expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/students/50002')).toBe(false);
  });

  it.each([
    ['ADMIN', '/unknown-page'],
    ['STAFF', '/unknown-page'],
    ['TEACHER', '/subject-editions/1/assignments/unknown'],
    ['STUDENT', '/chats/unknown'],
  ] as const)('shows a 404 and links back to the %s home', async (role, pathname) => {
    window.history.replaceState({}, '', pathname);
    backend({ ...base, role });
    start();

    expect(await screen.findByRole('heading', { name: '404 · Page not found' })).toBeTruthy();
    const topBar = within(screen.getByRole('banner'));
    const trail = within(topBar.getByRole('navigation', { name: 'Workspace breadcrumb' }));
    expect(trail.getAllByRole('link').map(link => link.textContent)).toEqual(['Home']);
    expect(topBar.queryByText('Page not found')).toBeNull();
    expect(window.location.pathname).toBe(pathname);
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }));
    expect(window.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { name: 'Hello, Alex Silva.' })).toBeTruthy();
    expect(topBar.getByText('Home')).toBeTruthy();
  });

  it.each([
    ['TEACHER', '/availability', 'Availability'],
    ['TEACHER', '/tutor-applications', 'Tutor applications'],
    ['STUDENT', '/help', 'Help'],
  ] as const)("a %s section's own page ends the breadcrumb on its name, not on Home (#672)", async (role, pathname, name) => {
    window.history.replaceState({}, '', pathname);
    backend({ ...base, role });
    start();

    const trail = within(await screen.findByRole('navigation', { name: 'Workspace breadcrumb' }));
    expect(trail.getAllByRole('link').map(link => link.textContent)).toEqual(['Home']);
    expect(await trail.findByText(name)).toBeTruthy();
  });

  it.each(['TEACHER', 'STAFF'] as const)('a %s goes home from the logo, and Home is not in the side menu', async (role) => {
    window.history.replaceState({}, '', '/unknown-page');
    backend({ ...base, role });
    start();

    await screen.findByRole('heading', { name: '404 · Page not found' });
    const menu = within(screen.getByRole('complementary', { name: 'Main navigation' }));
    expect(menu.queryByRole('link', { name: 'Home' })).toBeNull();
    const logo = menu.getByRole('link', { name: 'StudyMatch, home' });
    expect(logo.getAttribute('aria-current')).toBeNull();
    fireEvent.click(logo);
    expect(window.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { name: 'Hello, Alex Silva.' })).toBeTruthy();
    expect(menu.getByRole('link', { name: 'StudyMatch, home' }).getAttribute('aria-current')).toBe('page');
  });

  it('does not send a teacher to the student personality gate', async () => {
    backend({ ...base, role: 'TEACHER', personalityTestRequired: true });
    start();
    expect(await screen.findByText('Teacher workspace', { selector: 'p' })).toBeTruthy();
  });
});

describe('logout', () => {
  it.each(['ADMIN', 'STAFF', 'TEACHER', 'STUDENT'] as Role[])('ends the %s session and returns to login', async role => {
    const fetchMock = backend({ ...base, role });
    start();
    fireEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }));
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
    if (role !== 'STUDENT') expect(await screen.findByText('You have been logged out.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/users/logout', expect.objectContaining({ method: 'POST', credentials: 'include', headers: { 'X-XSRF-TOKEN': 'test-token' } }));
    expect(window.location.pathname).toBe('/login');
    // the socket calls happen in an effect, which can land a moment after the screen updates
    await waitFor(() => expect(disconnectChatSocket).toHaveBeenCalledTimes(role === 'STUDENT' || role === 'TEACHER' ? 1 : 0));
  });

  it.each(['ADMIN', 'STAFF', 'TEACHER', 'STUDENT'] as Role[])('opens the chat socket for %s only if they can chat', async role => {
    backend({ ...base, role });
    start();
    expect(await screen.findByRole('button', { name: 'Account menu' })).toBeTruthy();
    await waitFor(() => expect(connectChatSocket).toHaveBeenCalledTimes(role === 'STUDENT' || role === 'TEACHER' ? 1 : 0));
  });

  it('opens the chat socket only after the first password change', async () => {
    backend({ ...base, mustChangePassword: true });
    start();
    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeTruthy();
    expect(connectChatSocket).not.toHaveBeenCalled();
  });

  it.each(['ADMIN', 'STAFF', 'TEACHER', 'STUDENT'] as Role[])('keeps the %s first-password gate ahead of the role home', async role => {
    backend({ ...base, role, mustChangePassword: true });
    start();
    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open navigation' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Hello, Alex Silva.' })).toBeNull();
  });

  it('does not pretend a failed logout ended the server session', async () => {
    backend({ ...base, role: 'TEACHER' }, undefined, true);
    start();
    fireEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Log out' }));
    expect(await screen.findByText('Could not end your session. Check your connection and try again.')).toBeTruthy();
    expect(screen.getByText('Teacher workspace', { selector: 'p' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Log in' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    await waitFor(() => expect((screen.getByRole('menuitem', { name: 'Log out' }) as HTMLButtonElement).disabled).toBe(false));
  });
});
