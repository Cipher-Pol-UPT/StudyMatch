import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getCalendarEvents, type CalendarEventType } from '../../api/calendar';
import { isBackendError } from '../../api/errors';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Button, Card } from '../../studymatch-ui';
import { addDays, dayKey, weekStart } from './calendarDates';
import { TaskCalendar } from './TaskCalendar';
import type { CalendarTask } from './types';

const colors: Record<CalendarEventType, string> = {
  LESSON: 'var(--sm-tech)',
  ASSIGNMENT: 'var(--sm-lead)',
  EVALUATION_SESSION: 'var(--sm-creative)',
  STUDY_ROOM: 'var(--sm-exec)',
};

export function StudentWeek({ full = false, tasks, onTaskClick }: {
  full?: boolean;
  tasks?: CalendarTask[];
  onTaskClick?: (task: CalendarTask) => void;
}) {
  const { t, i18n } = useTranslation();
  const [offset, setOffset] = useState(0);
  const today = new Date();
  const start = weekStart(today, offset);
  const from = dayKey(start);
  const to = dayKey(addDays(start, 6));
  const load = useCallback(() => tasks ? Promise.resolve([]) : getCalendarEvents(from, to), [from, to, tasks]);
  const events = useRemoteData(from, load);
  const time = new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' });
  const calendarTasks = tasks ?? events.data?.map((event, index) => ({
    id: `${event.type}:${event.id}:${index}`,
    title: t('home.calendar.event', {
      type: t(`home.calendar.types.${event.type}`), title: event.title,
      when: event.startsAt ? time.format(new Date(event.startsAt)) : t('home.calendar.allDay'),
    }),
    date: event.date,
    color: colors[event.type],
  })) ?? [];
  const error = events.error;

  return (
    <section aria-labelledby="home-agenda" className={full ? 'home__calendar-page' : undefined}>
      <Card>
        <div className="home__agenda-head">
          {full ? <h1 id="home-agenda">{t('home.calendar.pageTitle')}</h1>
            : <h2 id="home-agenda">{t('home.thisWeek')}</h2>}
          {!full && <Link to="/calendar">{t('home.calendar.seeAll')}</Link>}
        </div>
        <TaskCalendar tasks={calendarTasks} today={today} weeks={1} showWeekends weekOffset={offset}
          onWeekOffsetChange={setOffset} onTaskClick={onTaskClick} maxVisible={full ? Infinity : undefined} />
        {error !== undefined ? (
          <div className="home__agenda-head">
            <p className="home__hint" role="alert">{isBackendError(error)
              ? t(`errors.${error.code}`, error.params ?? {}) : t('home.calendar.loadFailed')}</p>
            <Button variant="secondary" onClick={events.retry}>{t('profile.tryAgain')}</Button>
          </div>
        ) : events.loading && !tasks ? (
          <p className="home__hint" role="status">{t('home.calendar.loading')}</p>
        ) : calendarTasks.length === 0 && <p className="home__hint">{t('home.noTasksBody')}</p>}
      </Card>
    </section>
  );
}
