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
