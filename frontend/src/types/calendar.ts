// subscribe to my calendar (#455). url only comes back right after a new link is made, the backend keeps only its hash
export interface CalendarSubscription {
  subscribed: boolean;
  url: string | null;
}
