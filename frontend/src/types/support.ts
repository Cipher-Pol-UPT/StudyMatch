import type { OpenTicketRequest } from './tickets';

// someone who can't log in contacts support: the private link goes to this email (#366)
export interface GuestTicketRequest extends OpenTicketRequest {
  email: string;
}
