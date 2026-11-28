import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../src/i18n';
import { LoginPage } from '../src/pages/login/LoginPage';
import { GuestTicketPage } from '../src/pages/support/GuestTicketPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { TicketData } from '../src/types/tickets';

interface Sent { path: string; method: string; body: unknown }
type Answer = (call: Sent) => Response | undefined;

const json = (body: unknown, status = 200) => new Response(body === undefined ? null : JSON.stringify(body), { status });
const TOKEN = 'k3Yp-private_link';

// answers what the test asks for and records every call; the rest answers 204, like the login page's own calls
function backend(answer: Answer) {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'https://test.invalid');
    const call = { path: url.pathname, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : null };
    sent.push(call);
    return answer(call) ?? new Response(null, { status: 204 });
  }));
  return sent;
}

const ticket: TicketData = {
  id: 27, category: 'TECHNICAL', subject: 'I cannot log in after the reset', status: 'IN_PROGRESS',
  description: 'The login still says my password is wrong.', createdAt: '2026-11-20T10:00:00', updatedAt: '2026-11-21T09:30:00',
  replies: [{ id: 1, authorNumber: 9001, authorName: 'Sofia Staff', authorRole: 'STAFF', text: 'Try the reset link again.', createdAt: '2026-11-21T09:30:00' }],
};

function openContactSupport() {
  render(<StudyMatchProvider><LoginPage onLoggedIn={vi.fn()} /></StudyMatchProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'Contact support' }));
}

function fillTicket() {
  fireEvent.change(screen.getByLabelText(/Your email/), { target: { value: ' joana@example.com ' } });
  fireEvent.change(screen.getByLabelText(/Category/), { target: { value: 'TECHNICAL' } });
  fireEvent.change(screen.getByLabelText(/Subject/), { target: { value: 'I cannot log in ' } });
  fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'It says my password is wrong.' } });
}

function openLink(token = TOKEN) {
  render(
    <StudyMatchProvider>
      <MemoryRouter initialEntries={[`/support/${token}`]}>
        <Routes><Route path="/support/:token" element={<GuestTicketPage />} /></Routes>
      </MemoryRouter>
    </StudyMatchProvider>,
  );
}

beforeEach(async () => { await i18n.changeLanguage('en'); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('contact support from the login page', () => {
  it('sends the ticket trimmed and says to check the email for the link', async () => {
    const sent = backend(call => call.path === '/api/support/tickets/' ? json(undefined, 201) : undefined);
    openContactSupport();

    const send = screen.getByRole('button', { name: 'Send ticket' }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fillTicket();
    fireEvent.click(send);

    expect(await screen.findByText('Ticket sent')).toBeTruthy();
    expect(screen.getByText('Check your email for a link to follow your ticket. We sent it to joana@example.com.')).toBeTruthy();
    expect(sent.find(call => call.path === '/api/support/tickets/')).toEqual({ path: '/api/support/tickets/', method: 'POST',
      body: { email: 'joana@example.com', category: 'TECHNICAL', subject: 'I cannot log in', description: 'It says my password is wrong.' } });

    fireEvent.click(screen.getByRole('button', { name: 'Back to login' }));
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy();
  });

  it('shows the backend error when there were too many tickets, and keeps what was written', async () => {
    backend(call => call.path === '/api/support/tickets/' ? json({ code: 'TOO_MANY_TICKETS', params: { max: 3 } }, 429) : undefined);
    openContactSupport();
    fillTicket();
    fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }));

    expect(await screen.findByText('You can send up to 3 requests an hour. Please try again later.')).toBeTruthy();
    expect((screen.getByLabelText(/Subject/) as HTMLInputElement).value).toBe('I cannot log in ');
  });

  it("shows a field's error under it", async () => {
    backend(call => call.path === '/api/support/tickets/'
      ? json({ code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'email', code: 'EMAIL' }] }, 400) : undefined);
    openContactSupport();
    fillTicket();
    fireEvent.click(screen.getByRole('button', { name: 'Send ticket' }));

    expect(await screen.findByText('Enter a valid email address.')).toBeTruthy();
    expect(screen.getByLabelText(/Your email/).getAttribute('aria-invalid')).toBe('true');
  });
});

describe("a guest's private link", () => {
  it('opens the thread without logging in, with the helpdesk standing out, and sends a reply', async () => {
    const answered = { ...ticket, replies: [...ticket.replies,
      { id: 2, authorNumber: null, authorName: null, authorRole: null, text: 'Still the same.', createdAt: '2026-11-22T10:00:00' }] };
    const sent = backend(call => call.path === `/api/support/tickets/${TOKEN}` ? json(ticket)
      : call.path === `/api/support/tickets/${TOKEN}/replies` ? json(answered) : undefined);
    openLink();

    expect(await screen.findByRole('heading', { name: 'I cannot log in after the reset' })).toBeTruthy();
    const items = () => within(screen.getByRole('list', { name: 'Conversation' })).getAllByRole('listitem');
    expect(items().map(item => item.getAttribute('data-mine'))).toEqual(['true', 'false']);
    expect(within(items()[1]).getByText('Sofia Staff')).toBeTruthy();

    fireEvent.change(screen.getByRole('textbox', { name: 'Reply' }), { target: { value: ' Still the same. ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));

    await waitFor(() => expect(items()).toHaveLength(3));
    expect(items()[2].getAttribute('data-mine')).toBe('true');
    expect(sent.find(call => call.method === 'POST')?.body).toEqual({ text: 'Still the same.' });
    expect((screen.getByRole('textbox', { name: 'Reply' }) as HTMLTextAreaElement).value).toBe('');
  });

  it('a resolved ticket says replying opens it again', async () => {
    backend(call => call.path === `/api/support/tickets/${TOKEN}` ? json({ ...ticket, status: 'RESOLVED' }) : undefined);
    openLink();
    expect(await screen.findByText('This ticket is resolved. Replying opens it again.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reply and reopen' })).toBeTruthy();
  });

  it('a link that does not work says so, with Contact support', async () => {
    backend(call => call.path.startsWith('/api/support/tickets/') ? json({ code: 'NOT_FOUND' }, 404) : undefined);
    openLink('old-link');

    expect(await screen.findByText("This link doesn't work")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Contact support' }).getAttribute('href')).toBe('/?contact');
  });

  it('the link opens Contact support on the login page, and Back clears it from the address', () => {
    backend(() => undefined);
    window.history.pushState({}, '', '/?contact');
    render(<StudyMatchProvider><LoginPage onLoggedIn={vi.fn()} /></StudyMatchProvider>);
    expect(screen.getByRole('heading', { name: 'Contact support' })).toBeTruthy();

    // Back leaves the address without it, so a refresh opens the login form
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(window.location.search).toBe('');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
  });
});
