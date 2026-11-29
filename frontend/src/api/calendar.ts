import { request } from './client';

export type CalendarEventType = 'LESSON' | 'ASSIGNMENT' | 'EVALUATION_SESSION' | 'STUDY_ROOM';

export interface CalendarEventData {
  type: CalendarEventType;
  id: number;
  title: string;
  date: string;
  startsAt: string | null;
}

export const getCalendarEvents = (from: string, to: string) =>
  request<CalendarEventData[]>('GET', `/calendar?${new URLSearchParams({ from, to })}`);
