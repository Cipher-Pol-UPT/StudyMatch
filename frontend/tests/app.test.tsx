import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import i18n from '../src/i18n';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import { connectChatSocket } from '../src/api/chatSocket';

vi.mock('../src/api/chatSocket', () => ({ onChatSocketReconnect: () => () => undefined,
  // the connection is down, so nobody shows as online
  isChatSocketConnected: () => false, onChatSocketConnection: () => () => undefined, sendTyping: vi.fn(), connectChatSocket: vi.fn(), disconnectChatSocket: vi.fn(async () => {}), subscribeToChatEvents: vi.fn(() => () => undefined) }));

const student: CurrentUser = {
  number: 50001,
  name: 'Maria Costa',
  institutionalEmail: '50001@students.studymatch.com',
  role: 'STUDENT',
  mustChangePassword: false,
  personalityTestRequired: false,
};

// the home page's sticky notes ask for /notes/ too, which answers an empty board
function mockCurrentUserResponse(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).startsWith('/api/notes/')
    ? new Response('[]', { status: 200 })
    : new Response(JSON.stringify(body), { status })));
}

function renderApp() {
  render(<StudyMatchProvider><App /></StudyMatchProvider>);
}

beforeEach(async () => {
  window.history.replaceState({}, '', '/');
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('app start', () => {
  it('shows the loading screen until the session is known', async () => {
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();

    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Group work that starts on the right foot' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull());
  });

  it('shows section links on the landing page and opens the login form', async () => {
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();

    const navigation = await screen.findByRole('navigation', { name: 'Explore StudyMatch' });
    for (const [label, id] of [['Groups', 'groups'], ['StudyRooms', 'study-rooms'], ['For schools', 'for-schools'], ['Updates', 'updates']]) {
      expect(within(navigation).getByRole('link', { name: label }).getAttribute('href')).toBe(`#${id}`);
      expect(document.getElementById(id)).toBeTruthy();
    }
    fireEvent.click(screen.getAllByRole('link', { name: 'Log in' })[0]);
    expect(window.location.pathname).toBe('/login');
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
  });

  it('shows the 404 at an unknown address for guests and links back home', async () => {
    window.history.replaceState({}, '', '/unknown-page');
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();

    expect(await screen.findByRole('heading', { name: '404 · Page not found' })).toBeTruthy();
    expect(window.location.pathname).toBe('/unknown-page');
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }));
    expect(window.location.pathname).toBe('/');
    expect(await screen.findByRole('heading', { name: 'Group work that starts on the right foot' })).toBeTruthy();
  });

  it('shows the Portuguese 404 on an unknown nested address', async () => {
    await i18n.changeLanguage('pt');
    window.history.replaceState({}, '', '/chats/unknown');
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();

    expect(await screen.findByRole('heading', { name: '404 · Página não encontrada' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar ao início' }).getAttribute('href')).toBe('/');
  });

  it('leaves a valid protected address in place for sign-in', async () => {
    window.history.replaceState({}, '', '/subject-editions/1/assignments/2/sessions');
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();

    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
    expect(window.location.pathname).toBe('/subject-editions/1/assignments/2/sessions');
  });

  it('shows the 404 before onboarding and keeps the required step at home', async () => {
    window.history.replaceState({}, '', '/unknown-page');
    mockCurrentUserResponse(200, { ...student, mustChangePassword: true });
    renderApp();

    expect(await screen.findByRole('heading', { name: '404 · Page not found' })).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Back to home' }));
    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeTruthy();
  });

  it('opens the get started guide and links to institutional login', async () => {
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();
    const start = await screen.findAllByRole('link', { name: 'Get started' });
    fireEvent.click(start[0]);

    expect(window.location.pathname).toBe('/get-started');
    expect(await screen.findByRole('heading', { name: 'Get started with StudyMatch' })).toBeTruthy();
    expect(screen.getByText(/^Your school provides your StudyMatch account/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' }));
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
  });

  it('preserves direct links to contact support', async () => {
    window.history.replaceState({}, '', '/?contact');
    mockCurrentUserResponse(401, { code: 'UNAUTHENTICATED' });
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Contact support' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
    expect(window.location.pathname).toBe('/login');
  });

  it('restores the session of a logged in user', async () => {
    mockCurrentUserResponse(200, student);
    renderApp();

    expect(await screen.findByText('Hello, Maria Costa.')).toBeTruthy();
  });

  it('shows only the in-page breadcrumb on a student subject', async () => {
    window.history.replaceState({}, '', '/subjects/3');
    const subject = {
      subjectEditionId: 3, subjectCode: 'P1', subjectName: 'Programming I', ects: 6, academicYear: 2026,
      classSection: 'T1', status: 'IN_PROGRESS', finalGrade: null,
    };
    vi.stubGlobal('fetch', vi.fn(async input => {
      const url = String(input);
      const body = url === '/api/users/me' ? student
        : url.endsWith('/grades') ? { subject, assignments: [], weightsComplete: false }
        : url === '/api/students/me/subjects' ? [subject] : [];
      return new Response(JSON.stringify(body), { status: 200 });
    }));
    renderApp();

    expect(await screen.findByRole('heading', { level: 1, name: 'Programming I' })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Workspace breadcrumb' })).toBeNull();
    const trail = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(trail.getByText('Programming I').getAttribute('aria-current')).toBe('page');
    const parent = trail.getByRole('link', { name: 'My subjects' });
    expect(parent.getAttribute('href')).toBe('/subjects');
    fireEvent.click(parent);
    expect(await screen.findByRole('heading', { level: 1, name: 'My subjects' })).toBeTruthy();
    // the section's own page ends on its name (#672)
    expect(screen.getByRole('navigation', { name: 'Workspace breadcrumb' }).textContent).toBe('HomeSubjects');
  });

  it('sends a user with a one-time password to change it first', async () => {
    mockCurrentUserResponse(200, { ...student, mustChangePassword: true, personalityTestRequired: true });
    renderApp();

    expect(await screen.findByRole('heading', { name: 'Choose your password' })).toBeTruthy();
  });

  it('sends a student without a personality test to take it', async () => {
    mockCurrentUserResponse(200, { ...student, personalityTestRequired: true });
    renderApp();

    expect(await screen.findByText('Personality test')).toBeTruthy();
    expect(connectChatSocket).not.toHaveBeenCalled();
  });
});

describe('my profile', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  it('opens the profile page for a student on /profile', async () => {
    window.history.pushState({}, '', '/profile');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const body = url === '/api/users/me' ? student : {
        number: 50001, name: 'Maria Costa', banner: null, pfp: null, aboutMe: null, skills: [], interests: [],
        languages: ['PORTUGUESE'], tutorBadges: [], achievements: [], privateProfile: null,
      };
      return new Response(JSON.stringify(body), { status: 200 });
    }));
    renderApp();

    expect(await screen.findByRole('button', { name: 'Edit profile' })).toBeTruthy();
  });
});
