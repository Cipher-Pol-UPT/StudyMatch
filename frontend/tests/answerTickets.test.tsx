import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerTicket, getQueue, getQueueTicket, resolveTicket } from '../src/api/tickets';
import { getWholeQueue } from '../src/pages/help/helpdeskQueue';
import { HelpdeskOpenContext, useHelpdeskOpenCount } from '../src/pages/help/helpdeskOpen';
import i18n from '../src/i18n';
import { HelpdeskPage } from '../src/pages/help/HelpdeskPage';
import { HelpdeskTicketPage } from '../src/pages/help/HelpdeskTicketPage';
import { StudyMatchProvider } from '../src/studymatch-ui';
import type { Role } from '../src/types/enums';
import type { HelpdeskTicketData, QueueData, QueueTicketData } from '../src/types/tickets';

vi.mock('../src/api/tickets', () => ({
  getQueue: vi.fn(),
  getQueueTicket: vi.fn(),
  answerTicket: vi.fn(),
  resolveTicket: vi.fn(),
}));

const ME = 9001;
const row = (id: number, changes: Partial<QueueTicketData>): QueueTicketData => ({
  id, category: 'TECHNICAL', subject: `Ticket ${id}`, status: 'OPEN', createdAt: '2026-11-20T10:00:00', updatedAt: '2026-11-21T09:30:00',
  authorNumber: 50003, authorName: 'Diogo Student', guestEmail: null, ...changes,
});
const guest = row(27, { subject: 'I cannot log in after the reset', authorNumber: null, authorName: null, guestEmail: 'joana@example.com' });
const section = row(25, { subject: 'Can I change my class section?', category: 'OTHER' });
const grade = row(23, { subject: 'My grade is missing', category: 'GRADES_AND_ENROLMENT', status: 'IN_PROGRESS' });
const calendar = row(24, { subject: 'The calendar does not load', status: 'RESOLVED' });
const queue = (content: QueueTicketData[], openCount = 2, page = 0, totalPages = 1): QueueData => ({
  openCount, tickets: { content, page, size: 20, totalElements: content.length, totalPages },
});
const thread: HelpdeskTicketData = {
  ...grade, description: 'The grade for the project is not on my page yet.',
  replies: [{ id: 1, authorNumber: 50003, authorName: 'Diogo Student', authorRole: 'STUDENT', text: 'Any news?', createdAt: '2026-11-21T09:00:00' }],
};

// what the layout gives the helpdesk pages, to see they ask for the count again
const refresh = vi.fn();
function renderAt(path: string, role: Role = 'STAFF') {
  render(
    <StudyMatchProvider>
      <HelpdeskOpenContext.Provider value={{ count: 0, set: vi.fn(), refresh }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/helpdesk" element={<HelpdeskPage role={role} />} />
          <Route path="/helpdesk/:ticketId" element={<HelpdeskTicketPage me={ME} myName="Sofia Staff" />} />
        </Routes>
      </MemoryRouter>
      </HelpdeskOpenContext.Provider>
    </StudyMatchProvider>,
  );
}
const subjects = async () => (await screen.findAllByRole('row')).slice(1).map(item => item.querySelector('td')?.textContent);
const statusFilter = () => within(screen.getByRole('radiogroup', { name: 'Status' }));

beforeEach(async () => {
  await i18n.changeLanguage('en');
  vi.mocked(getQueue).mockResolvedValue(queue([guest, section, grade, calendar]));
  vi.mocked(getQueueTicket).mockResolvedValue(thread);
});
afterEach(() => {
  cleanup();
  vi.mocked(getQueue).mockReset();
  vi.mocked(answerTicket).mockReset();
  vi.mocked(resolveTicket).mockReset();
  refresh.mockReset();
});

describe('helpdesk queue', () => {
  it('lists the queue in its order with who asked, a guest by their email, and how many are Open', async () => {
    renderAt('/helpdesk');

    expect(await subjects()).toEqual(['I cannot log in after the reset', 'Can I change my class section?', 'My grade is missing', 'The calendar does not load']);
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]).getByText('joana@example.com')).toBeTruthy();
    expect(within(rows[0]).getByText('Guest')).toBeTruthy();
    expect(within(rows[1]).getByText('Diogo Student')).toBeTruthy();
    expect(within(rows[2]).getByText('Grades and enrolment')).toBeTruthy();
    expect(within(rows[3]).getByText('Resolved')).toBeTruthy();
    expect(statusFilter().getByRole('radio', { name: 'Open (2)' })).toBeTruthy();
  });

  it('filters by status and by category, together, and Clear filters shows everything again', async () => {
    renderAt('/helpdesk');
    await subjects();

    fireEvent.click(statusFilter().getByRole('radio', { name: 'Open (2)' }));
    expect(await subjects()).toEqual(['I cannot log in after the reset', 'Can I change my class section?']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), { target: { value: 'OTHER' } });
    expect(await subjects()).toEqual(['Can I change my class section?']);

    fireEvent.click(statusFilter().getByRole('radio', { name: 'Resolved' }));
    expect(await screen.findByText('No tickets match these filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await subjects()).toHaveLength(4);
  });

  it('the administrators answer only Account tickets, so there is no category to pick', async () => {
    vi.mocked(getQueue).mockResolvedValue(queue([row(26, { category: 'ACCOUNT', subject: 'My personal email is wrong' })], 1));
    renderAt('/helpdesk', 'ADMIN');

    expect(await subjects()).toEqual(['My personal email is wrong']);
    expect(screen.queryByRole('combobox', { name: 'Category' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Category' })).toBeNull();
  });

  it('says so when the queue is empty', async () => {
    vi.mocked(getQueue).mockResolvedValue(queue([], 0));
    renderAt('/helpdesk');
    expect(await screen.findByText('The queue is empty')).toBeTruthy();
  });

  it('loads every page of the queue, since the backend does not filter it', async () => {
    vi.mocked(getQueue).mockImplementation(async page => queue(page === 0 ? [guest] : [calendar], 1, page, 2));
    const whole = await getWholeQueue();
    expect(vi.mocked(getQueue).mock.calls.map(([page]) => page)).toEqual([0, 1]);
    expect(whole.tickets.content.map(item => item.id)).toEqual([27, 24]);
    expect(whole.openCount).toBe(1);
  });

  it('the side menu asks how many are Open once, and the helpdesk pages keep it current', async () => {
    vi.mocked(getQueue).mockResolvedValue(queue([], 3));
    const { result, rerender } = renderHook(({ enabled }) => useHelpdeskOpenCount(enabled), { initialProps: { enabled: true } });
    await waitFor(() => expect(result.current.count).toBe(3));
    rerender({ enabled: true });
    expect(getQueue).toHaveBeenCalledTimes(1);

    act(() => result.current.set(5));
    expect(result.current.count).toBe(5);
    vi.mocked(getQueue).mockResolvedValue(queue([], 2));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.count).toBe(2));
    expect(renderHook(() => useHelpdeskOpenCount(false)).result.current.count).toBe(0);
  });

  it('the queue page hands its Open count to the side menu', async () => {
    const set = vi.fn();
    render(
      <StudyMatchProvider>
        <HelpdeskOpenContext.Provider value={{ count: 0, set, refresh: vi.fn() }}>
          <MemoryRouter><HelpdeskPage role="STAFF" /></MemoryRouter>
        </HelpdeskOpenContext.Provider>
      </StudyMatchProvider>,
    );
    await waitFor(() => expect(set).toHaveBeenCalledWith(2));
  });
});

describe('answering a ticket', () => {
  it('shows who asked, the thread, and sends a trimmed reply that comes back as yours', async () => {
    vi.mocked(answerTicket).mockResolvedValue({ ...thread, replies: [...thread.replies,
      { id: 2, authorNumber: ME, authorName: 'Sofia Staff', authorRole: 'STAFF', text: 'We asked your teacher.', createdAt: '2026-11-22T10:00:00' }] });
    renderAt('/helpdesk/23');

    expect(await screen.findByRole('heading', { name: 'My grade is missing' })).toBeTruthy();
    expect(screen.getByText(/Diogo Student \(50003\) · Grades and enrolment/)).toBeTruthy();
    const conversation = within(screen.getByRole('list', { name: 'Conversation' }));
    expect(conversation.getAllByRole('listitem').map(item => item.getAttribute('data-mine'))).toEqual(['false', 'false']);

    fireEvent.change(screen.getByRole('textbox', { name: 'Reply' }), { target: { value: '  We asked your teacher.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }));

    await waitFor(() => expect(answerTicket).toHaveBeenCalledWith(23, 'We asked your teacher.'));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(await screen.findByText('Reply sent. The author was told.')).toBeTruthy();
    const last = within(screen.getByRole('list', { name: 'Conversation' })).getAllByRole('listitem').at(-1) as HTMLElement;
    expect(within(last).getByText('You')).toBeTruthy();
    expect(last.getAttribute('data-mine')).toBe('true');
    expect((screen.getByRole('textbox', { name: 'Reply' }) as HTMLTextAreaElement).value).toBe('');
  });

  it("a guest's ticket says the reply goes to their email", async () => {
    vi.mocked(getQueueTicket).mockResolvedValue({ ...guest, description: 'The login still says it is wrong.', replies: [] });
    renderAt('/helpdesk/27');
    expect(await screen.findByText("This person isn't logged in. Your reply goes to joana@example.com with a link to the ticket.")).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Conversation' })).getByText('Guest')).toBeTruthy();
  });

  it('Resolve marks it resolved and takes the button away', async () => {
    vi.mocked(resolveTicket).mockResolvedValue({ ...grade, status: 'RESOLVED', updatedAt: '2026-11-22T11:00:00' });
    renderAt('/helpdesk/23');
    fireEvent.click(await screen.findByRole('button', { name: 'Resolve' }));

    await waitFor(() => expect(resolveTicket).toHaveBeenCalledWith(23));
    expect(refresh).toHaveBeenCalled();
    expect(await screen.findByText('Ticket resolved. The author was told.')).toBeTruthy();
    expect(screen.getAllByText('Resolved').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Resolve' })).toBeNull();
    expect(screen.getByText('This ticket is resolved. Answering it puts it back In progress.')).toBeTruthy();
  });

  it('shows the backend error in a banner when it was already resolved', async () => {
    vi.mocked(resolveTicket).mockRejectedValue({ code: 'TICKET_ALREADY_RESOLVED' });
    renderAt('/helpdesk/23');
    fireEvent.click(await screen.findByRole('button', { name: 'Resolve' }));
    expect(await screen.findByText('This ticket is already resolved.')).toBeTruthy();
  });

  it('a ticket from the other queue is not found', async () => {
    vi.mocked(getQueueTicket).mockRejectedValue({ code: 'NOT_FOUND' });
    renderAt('/helpdesk/26');
    expect(await screen.findByText("We couldn't find what you were looking for.")).toBeTruthy();
  });
});
