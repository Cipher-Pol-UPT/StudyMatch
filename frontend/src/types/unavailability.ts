// the week grid's days (GR13), as the backend's DayOfWeek
export const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const;
export type Weekday = typeof WEEKDAYS[number];

// a 30-minute slot a teacher can't teach, start like "08:30" (#342)
export interface UnavailableSlotData { day: Weekday; start: string }

// one of your published classes a new slot falls on, times like "10:00"
export interface ClassInSlotData {
  subjectEditionId: number; subjectCode: string; subject: string; classSection: string;
  semester: number; day: Weekday; start: string; end: string;
}
