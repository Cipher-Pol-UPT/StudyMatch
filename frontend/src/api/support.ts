import type { GuestTicketRequest } from '../types/support';
import type { TicketData } from '../types/tickets';
import { request } from './client';

// support without logging in (#366): the private link goes only to the email, never in the answer. A few an hour per
// email and per network (TOO_MANY_TICKETS)
export const contactSupport = (ticket: GuestTicketRequest) => request<void>('POST', '/support/tickets/', ticket);
// the ticket behind a private link; a wrong or replaced link is NOT_FOUND
export const getGuestTicket = (token: string) => request<TicketData>('GET', `/support/tickets/${encodeURIComponent(token)}`);
export const replyAsGuest = (token: string, text: string) =>
  request<TicketData>('POST', `/support/tickets/${encodeURIComponent(token)}/replies`, { text });
