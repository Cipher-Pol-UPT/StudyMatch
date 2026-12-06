import type { CalendarEventType } from './enums';

// one event of your calendar (#357); a lesson made by hand has no end or room, an assignment is all day with only its date
export interface CalendarEventData {
  type: CalendarEventType; id: number; title: string; subjectEditionId: number | null; subjectCode: string | null; subject: string | null;
  allDay: boolean; date: string; startsAt: string | null; endsAt: string | null; classSection: string | null; room: string | null;
  // a StudyRoom's, null for the other events (#664)
  open: boolean | null; description: string | null;
}

// subscribe to my calendar (#455). url only comes back right after a new link is made, the backend keeps only its hash
export interface CalendarSubscription {
  subscribed: boolean;
  url: string | null;
}
