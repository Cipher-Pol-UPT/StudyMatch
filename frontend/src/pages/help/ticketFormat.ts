import type { StatusTone } from '../../studymatch-ui';
import { TicketCategory, type Role, type TicketStatus } from '../../types/enums';
import type { TicketAsker } from '../../types/tickets';

export const STATUS_TONE: Record<TicketStatus, StatusTone> = { OPEN: 'info', IN_PROGRESS: 'warning', RESOLVED: 'success' };

// the backend's local date-time, shown in the reader's language
export const formatWhen = (value: string, language: string) =>
  new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value));

// the categories a queue answers: the administrators take Account, Staff the rest (GR15)
export const queueCategories = (role: Role) => TicketCategory.filter(category => (category === 'ACCOUNT') === (role === 'ADMIN'));

// who asked: their name, or the email of a guest who contacted support
export const askerOf = (ticket: TicketAsker) => ticket.authorName ?? ticket.guestEmail ?? '';
