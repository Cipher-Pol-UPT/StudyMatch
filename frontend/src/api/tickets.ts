import type { HelpdeskTicketData, OpenTicketRequest, QueueData, QueueTicketData, TicketData, TicketSummaryData } from '../types/tickets';
import { request } from './client';

// Account goes to the Admin queue, the rest to Staff. Works before the personality test too
export const openTicket = (ticket: OpenTicketRequest) => request<TicketSummaryData>('POST', '/tickets/', ticket);
// the last one replied to first
export const getMyTickets = () => request<TicketSummaryData[]>('GET', '/tickets/mine');
export const getTicket = (id: number) => request<TicketData>('GET', `/tickets/${id}`);
// a Resolved ticket goes back to Open; answers with the whole thread
export const replyToTicket = (id: number, text: string) => request<TicketData>('POST', `/tickets/${id}/replies`, { text });

// the helpdesk (#364): Staff answer the Staff queue and the administrators the Account one. 20 a page, Open first
export const getQueue = (page: number) => request<QueueData>('GET', `/helpdesk/tickets/?page=${page}`);
// a ticket from the other queue is NOT_FOUND
export const getQueueTicket = (id: number) => request<HelpdeskTicketData>('GET', `/helpdesk/tickets/${id}`);
// it goes to In progress and the author is told; answers with the whole thread
export const answerTicket = (id: number, text: string) => request<HelpdeskTicketData>('POST', `/helpdesk/tickets/${id}/replies`, { text });
export const resolveTicket = (id: number) => request<QueueTicketData>('PUT', `/helpdesk/tickets/${id}/resolve`);
