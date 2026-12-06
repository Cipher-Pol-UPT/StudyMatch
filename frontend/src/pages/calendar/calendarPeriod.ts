import type { TFunction } from 'i18next';
import type { CalendarEventData } from '../../types/calendar';
import type { CalendarEventType } from '../../types/enums';

// View calendar (#358): the views, the days each one loads and how an event reads, apart from the page
export const VIEWS = ['month', 'week', 'day'] as const;
export type CalendarView = typeof VIEWS[number];
export type CalendarRole = 'STUDENT' | 'TEACHER';

// each type keeps the colour of its area in the menu
export const TYPE_COLOR: Record<CalendarEventType, string> = {
  LESSON: 'var(--sm-tech)',
  ASSIGNMENT: 'var(--sm-exec)',
  EVALUATION_SESSION: 'var(--sm-creative)',
  STUDY_ROOM: 'var(--sm-lead)',
};
// the filters in the order the issue lists them; a teacher's calendar never has StudyRooms, so it doesn't offer them
const TYPE_ORDER: CalendarEventType[] = ['LESSON', 'ASSIGNMENT', 'EVALUATION_SESSION', 'STUDY_ROOM'];
export const typesFor = (role: CalendarRole): CalendarEventType[] =>
  TYPE_ORDER.filter(type => role === 'STUDENT' || type !== 'STUDY_ROOM');

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const localDay = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
export const firstOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const isIsoDay = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && isoDay(localDay(value)) === value;

// the days a view loads: the six weeks the month grid shows (42, the most the backend gives at once), the week from
// Monday to Sunday, or the day
export function periodOf(view: CalendarView, day: Date) {
  if (view === 'day') return { from: day, to: day };
  const start = view === 'week' ? mondayOf(day) : mondayOf(firstOfMonth(day));
  return { from: start, to: addDays(start, view === 'week' ? 6 : 41) };
}

export const timeOf = (dateTime: string) => dateTime.slice(11, 16);

// what tells two events apart: an evaluation session carries its assignment's id, which several sessions share, and
// a teacher can have two of them at once in different rooms
export const keyOf = (event: CalendarEventData) => `${event.type}-${event.id}-${event.startsAt ?? event.date}-${event.room ?? ''}`;

// the page an event opens, for each role: a student's subject or the StudyRooms, a teacher's tab of that subject
export function linkOf(role: CalendarRole, event: CalendarEventData): { to: string; label: string } | undefined {
  if (event.type === 'STUDY_ROOM') return role === 'STUDENT' ? { to: '/study-rooms', label: 'calendar.open.rooms' } : undefined;
  if (event.subjectEditionId === null) return undefined;
  if (role === 'STUDENT') return { to: `/subjects/${event.subjectEditionId}`, label: 'calendar.open.subject' };
  const base = `/subject-editions/${event.subjectEditionId}`;
  if (event.type === 'LESSON') return { to: `${base}/students`, label: 'calendar.open.students' };
  if (event.type === 'ASSIGNMENT') return { to: `${base}/assignments`, label: 'calendar.open.assignments' };
  return { to: `${base}/assignments/${event.id}/sessions`, label: 'calendar.open.sessions' };
}

// the hours of an event: all day, from its start to its end, or its start alone for a lesson made by hand
export function whenOf(event: CalendarEventData, allDay: string) {
  if (event.allDay || !event.startsAt) return allDay;
  return event.endsAt ? `${timeOf(event.startsAt)} – ${timeOf(event.endsAt)}` : timeOf(event.startsAt);
}

// the lines under the title: its type, the subject when the title isn't already it, the class and the room
export function detailsOf(event: CalendarEventData, t: TFunction) {
  return [
    t(`calendar.type.${event.type}`), event.open ? t('calendar.openRoom') : null, event.subject !== event.title ? event.subject : null,
    event.classSection && t('calendar.classOf', { classSection: event.classSection }), event.room && t('calendar.roomOf', { room: event.room }),
  ].filter((detail): detail is string => !!detail);
}
