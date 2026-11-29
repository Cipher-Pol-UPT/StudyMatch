import type { CalendarSubscription } from '../types/calendar';
import { request } from './client';

// whether you have a link to subscribe to your calendar (#454), never the link itself
export const getCalendarSubscription = () => request<CalendarSubscription>('GET', '/calendar/subscription');
// a new link, only in this answer; the old one stops working
export const newCalendarSubscription = () => request<CalendarSubscription>('POST', '/calendar/subscription');
