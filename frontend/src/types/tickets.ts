import type { Role, TicketCategory, TicketStatus } from './enums';
import type { PageData } from './studentDirectory';

// a row of my tickets (#362)
export interface TicketSummaryData {
  id: number;
  category: TicketCategory;
  subject: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
}

// the author is null when a guest who contacted support wrote it
export interface TicketReplyData {
  id: number;
  authorNumber: number | null;
  authorName: string | null;
  authorRole: Role | null;
  text: string;
  createdAt: string;
}

// a ticket with its thread, oldest reply first
export interface TicketData extends TicketSummaryData {
  description: string;
  replies: TicketReplyData[];
}

export interface OpenTicketRequest {
  category: TicketCategory;
  subject: string;
  description: string;
}

// who asked, for the helpdesk: a user, or the email of a guest who contacted support (#364)
export interface TicketAsker {
  authorNumber: number | null;
  authorName: string | null;
  guestEmail: string | null;
}

// a row of a helpdesk queue
export interface QueueTicketData extends TicketSummaryData, TicketAsker {}

// a page of the queue, and how many in the whole queue are Open
export interface QueueData {
  openCount: number;
  tickets: PageData<QueueTicketData>;
}

// a ticket in the queue with its thread
export interface HelpdeskTicketData extends TicketData, TicketAsker {}
