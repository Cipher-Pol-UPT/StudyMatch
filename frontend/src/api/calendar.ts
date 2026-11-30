import type { CalendarEventData, CalendarSubscription } from '../types/calendar';
import type { CalendarEventType } from '../types/enums';
import { request } from './client';

// your events from one day to another, both included, up to 42 days (#357); no type means every type
export const getCalendar = (from: string, to: string, types: CalendarEventType[] = [], subjectEditionId?: number) => {
  const query = new URLSearchParams({ from, to });
  types.forEach(type => query.append('type', type));
  if (subjectEditionId !== undefined) query.set('subjectEditionId', String(subjectEditionId));
  return request<CalendarEventData[]>('GET', `/calendar?${query.toString()}`);
};

// whether you have a link to subscribe to your calendar (#454), never the link itself
export const getCalendarSubscription = () => request<CalendarSubscription>('GET', '/calendar/subscription');
// a new link, only in this answer; the old one stops working
export const newCalendarSubscription = () => request<CalendarSubscription>('POST', '/calendar/subscription');
