import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import i18n from '../src/i18n';
import { MissionsPage } from '../src/pages/student/missions/MissionsPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';
import type { MissionProgressData } from '../src/types/missions';

vi.mock('../src/api/chatSocket', () => ({
  connectChatSocket: vi.fn(),
  disconnectChatSocket: vi.fn(async () => {}),
  isChatSocketConnected: () => false,
  onChatSocketConnection: () => () => undefined,
  onChatSocketReconnect: () => () => undefined,
  subscribeToChatEvents: () => () => undefined,
}));

const user: CurrentUser = {
  number: 50001, name: 'Maria Costa', institutionalEmail: '50001@students.studymatch.com',
  role: 'STUDENT', mustChangePassword: false, personalityTestRequired: false,
};
const dayReset = '2026-09-04T23:00:00Z';
const weekReset = '2026-09-06T23:00:00Z';
const daily: MissionProgressData = {
  mission: 'SEND_MESSAGE', cadence: 'DAILY', goal: 1, progress: 1, coins: 50,
  completedAt: '2026-09-04T11:00:00Z', resetsAt: dayReset,
};
const weekly: MissionProgressData = {
  mission: 'BUILD_YOUR_NOTEBOOK', cadence: 'WEEKLY', goal: 3, progress: 2, coins: 100,
  completedAt: null, resetsAt: weekReset,
};
const oneOff: MissionProgressData = {
  mission: 'BOOK_A_SEAT', cadence: 'ONE_OFF', goal: 1, progress: 0, coins: 100,
  completedAt: null, resetsAt: null,
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const isMissionRequest = (url: string) => ['/api/students/me/missions', '/api/students/me/coins'].includes(url);

function backend(load: (url: string) => Response, role = user.role) {
  const fetchMock = vi.fn<typeof fetch>(async url => {
    const path = String(url);
    if (path === '/api/users/me') return json({ ...user, role });
    if (isMissionRequest(path)) return load(path);
    return json([], 200);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function openPage() {
  render(<StudyMatchProvider><MissionsPage /></StudyMatchProvider>);
}

beforeEach(async () => {
  window.history.replaceState({}, '', '/');
  await i18n.changeLanguage('en');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('student missions', () => {
  it('shows the backend balance, goals, progress, rewards, completion and cadence', async () => {
    // Arrange
    backend(url => json(url.endsWith('/coins') ? { balance: 375 } : [weekly, oneOff, daily]));

    // Act
    openPage();

    // Assert
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(await screen.findByText('375')).toBeTruthy();
    expect(screen.getByText('Coin balance')).toBeTruthy();
    const complete = within(screen.getByRole('article', { name: 'Send a message' }));
    expect(complete.getByText('Completed')).toBeTruthy();
    expect(complete.getByText('50 coins')).toBeTruthy();
    expect(complete.getByText('1 / 1')).toBeTruthy();
    expect(complete.getByText(/Resets/).getAttribute('datetime')).toBe(dayReset);

    const week = within(screen.getByRole('region', { name: 'Weekly missions' }));
    expect(week.getByText('Create a non-empty note or edit a note’s text on 3 different days.')).toBeTruthy();
    expect(week.getByText('100 coins')).toBeTruthy();
    expect(week.getByText('2 / 3')).toBeTruthy();
    expect(week.getByText('Incomplete')).toBeTruthy();
    expect(week.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('2');
    expect(week.getByRole('progressbar').getAttribute('aria-valuemax')).toBe('3');
    expect(week.getByText(/Resets/).getAttribute('datetime')).toBe(weekReset);
    expect(screen.getByRole('region', { name: 'Daily missions' })).toBeTruthy();
    const once = within(screen.getByRole('region', { name: 'One-off missions' }));
    expect(once.getByText('Book a seat')).toBeTruthy();
    expect(once.queryByText(/Resets/)).toBeNull();
  });

  it('retries both requests and keeps a zero balance visible with an empty catalogue', async () => {
    // Arrange
    let unavailable = true;
    const fetchMock = backend(url => url.endsWith('/coins')
      ? json({ balance: 0 })
      : unavailable ? json({ code: 'UNEXPECTED_ERROR' }, 503) : json([]));

    // Act
    openPage();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    unavailable = false;
    fireEvent.click(retry);

    // Assert
    expect(await screen.findByText('No missions available')).toBeTruthy();
    expect(screen.getByText('0')).toBeTruthy();
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/students/me/missions', '/api/students/me/coins',
      '/api/students/me/missions', '/api/students/me/coins',
    ]);
  });

  it('reloads at the reported reset and renders the next period returned by the backend', async () => {
    // Arrange
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-09-04T22:59:59Z'));
    let period = daily;
    backend(url => json(url.endsWith('/coins') ? { balance: 50 } : [period]));
    openPage();
    await act(async () => {});
    expect(screen.getByText('Completed')).toBeTruthy();

    // Act
    period = { ...daily, progress: 0, completedAt: null, resetsAt: '2026-09-05T23:00:00Z' };
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); });

    // Assert
    expect(screen.getByText('Incomplete')).toBeTruthy();
    expect(screen.getByText('0 / 1')).toBeTruthy();
    expect(screen.getByText('50')).toBeTruthy();
    expect(screen.getByText(/Resets/).getAttribute('datetime')).toBe(period.resetsAt);
  });

  it('opens the page from the student navigation', async () => {
    // Arrange
    backend(url => json(url.endsWith('/coins') ? { balance: 50 } : []));
    render(<StudyMatchProvider><App /></StudyMatchProvider>);

    // Act
    const nav = await screen.findByRole('complementary', { name: 'Main navigation' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Missions' }));

    // Assert
    expect(await screen.findByRole('heading', { name: 'Missions' })).toBeTruthy();
    expect(await screen.findByText('50')).toBeTruthy();
    expect(window.location.pathname).toBe('/missions');
  });

  it.each(['TEACHER', 'STAFF', 'ADMIN'] as const)('does not open the route or fetch missions for %s', async role => {
    // Arrange
    const fetchMock = backend(() => json([]), role);
    window.history.replaceState({}, '', '/missions');

    // Act
    render(<StudyMatchProvider><App /></StudyMatchProvider>);

    // Assert
    expect(await screen.findByRole('heading', { name: '404 · Page not found' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Missions' })).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => isMissionRequest(String(url)))).toBe(false);
  });
});
