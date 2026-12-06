import { WEEKDAYS, type UnavailableSlotData, type Weekday } from '../../types/unavailability';

// a session is Monday to Friday, 8:00 to 20:00, on the hour or half hour (#657)
export const FIRST_TIME = '08:00';
export const LAST_TIME = '20:00';
const SLOT_MINUTES = 30;

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const time = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

// every half hour from 8:00 to 20:00, both included
export const HALF_HOURS: string[] = Array.from({ length: (minutes(LAST_TIME) - minutes(FIRST_TIME)) / SLOT_MINUTES + 1 },
  (_, index) => time(minutes(FIRST_TIME) + index * SLOT_MINUTES));

// the date's weekday as the backend names it, or null on a weekend or without a date. read as a local day, so a
// yyyy-mm-dd never shifts a day with the time zone
export function weekdayOf(date: string): Weekday | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const index = (new Date(year, month - 1, day).getDay() + 6) % 7;
  return WEEKDAYS[index] ?? null;
}

// the starts of the slots the teacher can't teach on that date, in time order
export function blockedOn(date: string, slots: UnavailableSlotData[]): string[] {
  const weekday = weekdayOf(date);
  return slots.filter(slot => slot.day === weekday).map(slot => slot.start.slice(0, 5))
    .sort((first, second) => minutes(first) - minutes(second));
}

// the first of those slots that start to end overlaps, a slot being 30 minutes; touching ends don't clash
export function firstClash(start: string, end: string, blocked: string[]): string | undefined {
  if (!start || !end) return undefined;
  return blocked.find(slot => minutes(slot) < minutes(end) && minutes(slot) + SLOT_MINUTES > minutes(start));
}
