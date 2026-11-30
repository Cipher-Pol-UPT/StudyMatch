import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { CalendarEventData } from '../../types/calendar';
import { detailsOf, keyOf, localDay, TYPE_COLOR, whenOf } from './calendarPeriod';

interface EventListProps {
  events: CalendarEventData[];
  onOpen: (event: CalendarEventData) => void;
  // a week's all-day events say which day they're on
  withDay?: boolean;
}

// a day's events in the backend's order, the all-day ones first, each a button that opens its card (#358)
export function EventList({ events, onOpen, withDay }: EventListProps) {
  const { t, i18n } = useTranslation();
  const weekday = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  if (events.length === 0) return <p className="calendar-list__free">{t('calendar.freeDay')}</p>;
  return (
    <ul className="calendar-list">
      {events.map((event) => (
        <li key={keyOf(event)}>
          <button type="button" className="calendar-event" style={{ '--calendar-color': TYPE_COLOR[event.type] } as CSSProperties}
            onClick={() => onOpen(event)}>
            <span className="calendar-event__time">{withDay ? weekday.format(localDay(event.date)) : whenOf(event, t('calendar.allDay'))}</span>
            <strong className="calendar-event__title">{event.title}</strong>
            <span className="calendar-event__meta">{detailsOf(event, t).join(' · ')}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

