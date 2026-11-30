import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { getCalendarSubscription, newCalendarSubscription } from '../src/api/calendar';
import { SubscribeCalendarButton } from '../src/components/calendar/SubscribeCalendar';
import i18n from '../src/i18n';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { CurrentUser } from '../src/types/currentUser';

vi.mock('../src/api/calendar', () => ({
  getCalendar: vi.fn(async () => []),
  getCalendarSubscription: vi.fn(),
  newCalendarSubscription: vi.fn(),
}));
vi.mock('../src/api/chatSocket', () => ({ onChatSocketReconnect: () => () => undefined,
  isChatSocketConnected: () => false, onChatSocketConnection: () => () => undefined, sendTyping: vi.fn(), connectChatSocket: vi.fn(), disconnectChatSocket: vi.fn(async () => {}), subscribeToChatEvents: vi.fn(() => () => undefined) }));

const OLD = 'http://localhost:5173/api/calendar/feed/old-token.ics';
const NEW = 'http://localhost:5173/api/calendar/feed/new-token.ics';
const writeText = vi.fn<(text: string) => Promise<void>>();

const dialog = () => screen.getByRole('dialog', { name: 'Subscribe to your calendar' });

async function openDialog() {
  render(<StudyMatchProvider><SubscribeCalendarButton /></StudyMatchProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
  return dialog();
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  writeText.mockResolvedValue();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.mocked(getCalendarSubscription).mockReset();
  vi.mocked(newCalendarSubscription).mockReset();
  writeText.mockReset();
  vi.unstubAllGlobals();
});

describe('subscribe to my calendar', () => {
  it('makes the first link without asking, and copies it', async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: false, url: null });
    vi.mocked(newCalendarSubscription).mockResolvedValue({ subscribed: true, url: NEW });
    const subscribe = await openDialog();
    expect(await within(subscribe).findByText(/You don't have a link yet/)).toBeTruthy();

    // Act
    fireEvent.click(within(subscribe).getByRole('button', { name: 'Make a link' }));
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'Copy' }));

    // Assert
    expect(within(subscribe).getByLabelText('Your private link')).toHaveProperty('value', NEW);
    expect(screen.queryByRole('dialog', { name: 'Make a new link?' })).toBeNull();
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(NEW));
    expect(await screen.findByText('Link copied.')).toBeTruthy();
    expect(within(subscribe).getByText('Google Calendar')).toBeTruthy();
    expect(within(subscribe).getByText('Apple Calendar')).toBeTruthy();
  });

  it('stays open while the new link is on its way, so it is not lost', async () => {
    // Arrange
    let answer: (subscription: { subscribed: boolean; url: string }) => void = () => undefined;
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: false, url: null });
    vi.mocked(newCalendarSubscription).mockReturnValue(new Promise(resolve => { answer = resolve; }));
    const subscribe = await openDialog();
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'Make a link' }));

    // Act
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(within(subscribe).getByRole('button', { name: 'Close' }));
    answer({ subscribed: true, url: NEW });

    // Assert
    expect(await within(dialog()).findByLabelText('Your private link')).toHaveProperty('value', NEW);
  });

  it('with a link already made, asks before a new one and then shows it', async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: true, url: null });
    vi.mocked(newCalendarSubscription).mockResolvedValue({ subscribed: true, url: NEW });
    const subscribe = await openDialog();
    expect(await within(subscribe).findByText(/You already have a link/)).toBeTruthy();
    expect(within(subscribe).queryByLabelText('Your private link')).toBeNull();

    // Act
    fireEvent.click(within(subscribe).getByRole('button', { name: 'New link' }));
    const confirm = await screen.findByRole('dialog', { name: 'Make a new link?' });
    expect(newCalendarSubscription).not.toHaveBeenCalled();
    fireEvent.click(within(confirm).getByRole('button', { name: 'New link' }));

    // Assert
    expect(await within(dialog()).findByLabelText('Your private link')).toHaveProperty('value', NEW);
    expect(newCalendarSubscription).toHaveBeenCalledTimes(1);
  });

  it('a newer link takes the old one out of the dialog', async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: false, url: null });
    vi.mocked(newCalendarSubscription)
      .mockResolvedValueOnce({ subscribed: true, url: OLD })
      .mockResolvedValueOnce({ subscribed: true, url: NEW });
    const subscribe = await openDialog();
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'Make a link' }));
    expect(await within(subscribe).findByDisplayValue(OLD)).toBeTruthy();

    // Act
    fireEvent.click(within(subscribe).getByRole('button', { name: 'New link' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Make a new link?' })).getByRole('button', { name: 'New link' }));

    // Assert
    expect(await within(dialog()).findByDisplayValue(NEW)).toBeTruthy();
    expect(within(dialog()).queryByDisplayValue(OLD)).toBeNull();
  });

  it('cancelling the new link keeps the old one', async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: true, url: null });
    const subscribe = await openDialog();
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'New link' }));

    // Act
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Make a new link?' })).getByRole('button', { name: 'Cancel' }));

    // Assert
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Make a new link?' })).toBeNull());
    expect(newCalendarSubscription).not.toHaveBeenCalled();
    expect(within(dialog()).getByText(/You already have a link/)).toBeTruthy();
  });

  it("shows the backend's error in the dialog", async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: false, url: null });
    vi.mocked(newCalendarSubscription).mockRejectedValue({ code: 'ACCESS_DENIED' });
    const subscribe = await openDialog();

    // Act
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'Make a link' }));

    // Assert
    expect(await within(subscribe).findByText("You don't have permission to do this.")).toBeTruthy();
    expect(within(subscribe).queryByLabelText('Your private link')).toBeNull();
  });

  it('when loading fails, says so in the dialog', async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockRejectedValue(new Error('Offline'));

    // Act
    const subscribe = await openDialog();

    // Assert
    expect(await within(subscribe).findByText(i18n.t('common.unexpectedError'))).toBeTruthy();
    expect(within(subscribe).queryByRole('button', { name: 'Make a link' })).toBeNull();
  });

  it("when the browser can't copy, says to copy it by hand", async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: false, url: null });
    vi.mocked(newCalendarSubscription).mockResolvedValue({ subscribed: true, url: NEW });
    writeText.mockRejectedValue(new Error('Denied'));
    const subscribe = await openDialog();
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'Make a link' }));

    // Act
    fireEvent.click(await within(subscribe).findByRole('button', { name: 'Copy' }));

    // Assert
    expect(await screen.findByText("Couldn't copy the link. Select it and copy it yourself.")).toBeTruthy();
  });
});

describe('the teacher\'s account menu', () => {
  const base: CurrentUser = { number: 1, name: 'Alex Silva', institutionalEmail: 'alex@studymatch.com', role: 'TEACHER', mustChangePassword: false, personalityTestRequired: false };

  function startAs(user: CurrentUser) {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async input => String(input) === '/api/users/me'
      ? new Response(JSON.stringify(user), { status: 200 })
      : new Response(JSON.stringify([]), { status: 200 })));
    window.history.replaceState({}, '', '/');
    render(<StudyMatchProvider><App /></StudyMatchProvider>);
  }

  it('opens the subscription for a teacher', async () => {
    // Arrange
    vi.mocked(getCalendarSubscription).mockResolvedValue({ subscribed: false, url: null });
    startAs(base);

    // Act
    fireEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Subscribe to your calendar' }));

    // Assert
    expect(await within(dialog()).findByRole('button', { name: 'Make a link' })).toBeTruthy();
  });

  it("isn't there for Staff, who have no calendar", async () => {
    // Arrange
    startAs({ ...base, role: 'STAFF' });

    // Act
    fireEvent.click(await screen.findByRole('button', { name: 'Account menu' }));

    // Assert
    expect(await screen.findByRole('menuitem', { name: 'Log out' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Subscribe to your calendar' })).toBeNull();
  });
});
