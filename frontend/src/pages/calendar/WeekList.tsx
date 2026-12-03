import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../studymatch-ui';
import type { CalendarEventData } from '../../types/calendar';
import { addDays, isoDay, mondayOf } from './calendarPeriod';
import { EventList } from './EventList';

interface WeekListProps {
  monday: Date;
  events: CalendarEventData[];
  onWeekChange: (monday: Date) => void;
  onOpen: (event: CalendarEventData) => void;
}

// the week on a phone (#510): a list day by day instead of the grid, so nothing scrolls sideways. Every day from
// Monday to Sunday, an empty one says it's free
export function WeekList({ monday, events, onWeekChange, onOpen }: WeekListProps) {
  const { t, i18n } = useTranslation();
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const thisMonday = mondayOf(new Date());
  const longDay = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' });
  const short = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short' });
  const range = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <section className="calendar-weeklist" aria-label={t('calendar.weekLabel')}>
      <div className="calendar-day__bar">
        <span className="calendar-weeklist__range" aria-live="polite">{`${short.format(days[0])} – ${range.format(days[days.length - 1])}`}</span>
        <div className="calendar-day__nav">
          <IconButton icon={ChevronLeft} variant="ghost" size="sm" label={t('ui.previous_week')} onClick={() => onWeekChange(addDays(monday, -7))} />
          <Button variant="secondary" size="sm" disabled={isoDay(monday) === isoDay(thisMonday)} onClick={() => onWeekChange(thisMonday)}>
            {t('ui.this_week')}
          </Button>
          <IconButton icon={ChevronRight} variant="ghost" size="sm" label={t('ui.next_week')} onClick={() => onWeekChange(addDays(monday, 7))} />
        </div>
      </div>
      {/* an empty week is said once above the view, like the month and the day */}
      {events.length > 0 && days.map(day => (
        <section key={isoDay(day)} className="calendar-weeklist__day" aria-labelledby={`calendar-weeklist-${isoDay(day)}`}>
          <h2 id={`calendar-weeklist-${isoDay(day)}`} className="calendar-page__day">{longDay.format(day)}</h2>
          <EventList events={events.filter(event => event.date === isoDay(day))} onOpen={onOpen} />
        </section>
      ))}
    </section>
  );
}
