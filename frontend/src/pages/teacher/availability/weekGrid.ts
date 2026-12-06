import type { CalendarEventData } from '../../../types/calendar';
import { WEEKDAYS, type UnavailableSlotData, type Weekday } from '../../../types/unavailability';

// 8:00 to 19:30, every half hour, so the last slot ends at 20:00 (GR13)
export const SLOT_STARTS = Array.from({ length: 24 }, (_, index) => {
  const minutes = 8 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${minutes % 60 === 0 ? '00' : '30'}`;
});

export const slotKey = (day: Weekday, start: string) => `${day} ${start}`;
export const keysOf = (slots: UnavailableSlotData[]) => new Set(slots.map(slot => slotKey(slot.day, slot.start)));

// in the grid's order, Monday first and then by time, which is the order the backend answers in
export const slotsOf = (keys: Set<string>): UnavailableSlotData[] =>
  WEEKDAYS.flatMap(day => SLOT_STARTS.filter(start => keys.has(slotKey(day, start))).map(start => ({ day, start })));

export const endOf = (start: string) => SLOT_STARTS[SLOT_STARTS.indexOf(start) + 1] ?? '20:00';

// the day's name in the app's language; 2024-01-01 was a Monday
export const dayName = (day: Weekday, language: string, weekday: 'long' | 'short' = 'long') =>
  new Intl.DateTimeFormat(language, { weekday }).format(new Date(2024, 0, 1 + WEEKDAYS.indexOf(day)));

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// the Monday to Friday to look the teacher's classes up in: this week, or the next one from Saturday (#662)
export function lessonWeek(today: Date) {
  const day = today.getDay();
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + (day === 0 ? 1 : day === 6 ? 2 : 1 - day));
  const friday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 4);
  return { from: iso(monday), to: iso(friday) };
}

// each half hour a lesson covers, keyed like the grid, with "Subject · class" to show on it.
// A lesson Staff made by hand has no end, so only its first half hour counts
export function classesOf(events: CalendarEventData[]) {
  const classes = new Map<string, string>();
  for (const event of events) {
    if (event.type !== 'LESSON' || !event.startsAt) continue;
    const start = new Date(event.startsAt);
    const day = WEEKDAYS[start.getDay() - 1];
    if (!day) continue;
    const from = start.getHours() * 60 + start.getMinutes();
    const end = event.endsAt ? new Date(event.endsAt) : null;
    const to = end ? end.getHours() * 60 + end.getMinutes() : from + 30;
    const label = [event.subject, event.classSection].filter(Boolean).join(' · ');
    SLOT_STARTS.forEach(slot => {
      const [hours, minutes] = slot.split(':').map(Number);
      const at = hours * 60 + minutes;
      if (at + 30 > from && at < to) classes.set(slotKey(day, slot), label);
    });
  }
  return classes;
}
