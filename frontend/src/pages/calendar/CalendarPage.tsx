import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { getCalendar } from '../../api/calendar';
import { getMySubjects } from '../../api/enrolments';
import { isBackendError } from '../../api/errors';
import { getMySubjectEditions } from '../../api/studentDirectory';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Calendar, Chip, ChipGroup, EmptyState, IconButton, Segmented, Select, Spinner, WeekTimetable } from '../../studymatch-ui';
import type { CalendarEventData } from '../../types/calendar';
import type { CalendarEventType } from '../../types/enums';
import {
  addDays, detailsOf, firstOfMonth, isIsoDay, isoDay, keyOf, localDay, mondayOf, periodOf, TYPE_COLOR, typesFor, VIEWS,
  type CalendarRole, type CalendarView,
} from './calendarPeriod';
import { EventCard } from './EventCard';
import { EventList } from './EventList';
import './calendar.css';

interface SubjectOption { value: string; label: string }

// the subjects to filter by: this year's, the latest year a student is enrolled in or a teacher teaches
const latest = <T extends { academicYear: number }>(list: T[]) => {
  const year = Math.max(...list.map(item => item.academicYear));
  return list.filter(item => item.academicYear === year);
};
const studentSubjects = () => getMySubjects().then(list => latest(list)
  .map((item): SubjectOption => ({ value: String(item.subjectEditionId), label: `${item.subjectCode} · ${item.subjectName}` })));
const teacherSubjects = () => getMySubjectEditions().then(list => latest(list)
  .map((item): SubjectOption => ({ value: String(item.id), label: `${item.subject.code} · ${item.subject.name}` })));

// the request of one period and choice of filters, from the key the page keeps it under
const loadCalendar = (query: string) => {
  const [from, to, types, subject] = query.split('|');
  return getCalendar(from, to, types ? types.split(',') as CalendarEventType[] : [], subject ? Number(subject) : undefined);
};

// where the week's seven columns no longer fit, so it's a list of days instead (#510)
const PHONE = '(max-width: 760px)';

function usePhone() {
  const [phone, setPhone] = useState(() => !!window.matchMedia?.(PHONE).matches);
  useEffect(() => {
    const query = window.matchMedia?.(PHONE);
    if (!query) return undefined;
    const change = () => setPhone(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return phone;
}

interface CalendarPageProps {
  role: CalendarRole;
}

// View calendar (#358): your lessons, assignments, evaluation sessions and StudyRooms by month, week or day. The view,
// the day and the filters live in the address, so they stay while moving between periods and after a reload
export function CalendarPage({ role }: CalendarPageProps) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [opened, setOpened] = useState<CalendarEventData>();
  const allTypes = typesFor(role);
  const phone = usePhone();

  const view: CalendarView = VIEWS.find(item => item === params.get('view')) ?? 'month';
  const today = isoDay(new Date());
  const dayIso = isIsoDay(params.get('date')) ? params.get('date') as string : today;
  const day = localDay(dayIso);
  const picked = allTypes.filter(type => params.getAll('type').includes(type));
  const types = picked.length > 0 ? picked : allTypes;
  const subject = Number(params.get('subject')) || undefined;

  const { from, to } = periodOf(view, day);
  const fromIso = isoDay(from);
  const toIso = isoDay(to);
  // every type is the same as none, so the address and the request only carry a narrower choice
  const typesKey = types.length === allTypes.length ? '' : types.join(',');
  const query = [fromIso, toIso, typesKey, subject ?? ''].join('|');
  const load = useCallback(() => loadCalendar(query), [query]);
  const calendar = useRemoteData(`calendar:${query}`, load);
  const subjects = useRemoteData(`calendar-subjects:${role}`, role === 'STUDENT' ? studentSubjects : teacherSubjects);
  const events = calendar.data ?? [];

  const update = (changes: Record<string, string | string[] | undefined>) => setParams((current) => {
    const next = new URLSearchParams(current);
    Object.entries(changes).forEach(([name, value]) => {
      next.delete(name);
      (Array.isArray(value) ? value : value ? [value] : []).forEach(item => next.append(name, item));
    });
    return next;
  }, { replace: true });
  const toggle = (type: CalendarEventType) => {
    const next = types.includes(type) ? types.filter(item => item !== type) : allTypes.filter(item => item === type || types.includes(item));
    update({ type: next.length === allTypes.length ? undefined : next });
  };
  const goTo = (date: Date) => update({ date: isoDay(date) === today ? undefined : isoDay(date) });

  const filtered = typesKey !== '' || subject !== undefined;
  // a period with nothing says so once, above the view, so the picked day's list doesn't say it again
  const empty = !calendar.loading && calendar.error === undefined && events.length === 0;
  const failure = calendar.error === undefined ? undefined
    : isBackendError(calendar.error) ? t(`errors.${calendar.error.code}`, calendar.error.params ?? {}) : t('common.unexpectedError');
  const longDay = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const onDay = events.filter(event => event.date === dayIso);
  const byKey = new Map(events.map(event => [keyOf(event), event]));
  const monday = mondayOf(day);
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const weekRange = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' }).formatRange(monday, addDays(monday, 6));

  return (
    <div className="role-page calendar-page">
      <header>
        <h1 className="sm-h2">{t('calendar.title')}</h1>
        <p className="sm-caption">{t(`calendar.intro.${role}`)}</p>
      </header>

      <div className="calendar-page__bar">
        <Segmented label={t('calendar.view')} size="sm" value={view} onValueChange={(next) => update({ view: next === 'month' ? undefined : next })}
          options={VIEWS.map(item => ({ value: item, label: t(`calendar.views.${item}`) }))} />
        {/* the week's timetable brings its own This week button; on a phone the week is a list without it */}
        {(view !== 'week' || phone) && (
          <Button variant="secondary" size="sm" disabled={dayIso === today} onClick={() => goTo(new Date())}>{t('calendar.today')}</Button>
        )}
      </div>

      <div className="calendar-page__filters">
        <ChipGroup aria-label={t('calendar.types')}>
          {allTypes.map((type) => {
            const on = types.includes(type);
            return (
              <Chip key={type} size="sm" selected={on} disabled={on && types.length === 1} onClick={() => toggle(type)}>
                <span className="calendar-dot" style={{ '--calendar-color': TYPE_COLOR[type] } as CSSProperties} aria-hidden />
                {t(`calendar.type.${type}`)}
              </Chip>
            );
          })}
        </ChipGroup>
        <Select label={t('calendar.subject')} containerClassName="calendar-page__subject" value={subject ? String(subject) : ''}
          options={[{ value: '', label: t('calendar.allSubjects') }, ...(subjects.data ?? [])]}
          onChange={(event) => update({ subject: event.target.value || undefined })} />
      </div>

      {failure && (
        <Banner tone="danger" action={<Button variant="secondary" size="sm" onClick={calendar.retry}>{t('profile.tryAgain')}</Button>}>
          {failure}
        </Banner>
      )}
      {calendar.loading && <div className="calendar-page__loading" aria-live="polite"><Spinner /></div>}
      {empty && (
        <EmptyState compact icon={CalendarDays} title={t(filtered ? 'calendar.emptyFiltered' : 'calendar.empty')}
          body={t(`calendar.emptyBody.${view}`)} />
      )}

      {view === 'month' && (
        <div className="calendar-month">
          <Calendar month={firstOfMonth(day)} value={day}
            onMonthChange={(month) => goTo(month)} onValueChange={(date) => goTo(date)}
            events={events.map(event => ({ date: event.date, color: TYPE_COLOR[event.type], label: event.title }))} />
          <section className="calendar-month__day" aria-labelledby="calendar-day-title">
            <h2 id="calendar-day-title" className="calendar-page__day">{longDay.format(day)}</h2>
            {!empty && <EventList events={onDay} onOpen={setOpened} />}
          </section>
        </div>
      )}

      {view === 'week' && phone && (
        <section className="calendar-day" aria-labelledby="calendar-week-title">
          <div className="calendar-day__bar">
            <h2 id="calendar-week-title" className="calendar-page__day" aria-live="polite">{weekRange}</h2>
            <div className="calendar-day__nav">
              <IconButton icon={ChevronLeft} variant="ghost" size="sm" label={t('calendar.previousWeek')} onClick={() => goTo(addDays(monday, -7))} />
              <IconButton icon={ChevronRight} variant="ghost" size="sm" label={t('calendar.nextWeek')} onClick={() => goTo(addDays(monday, 7))} />
            </div>
          </div>
          {!empty && weekDays.map((weekDay) => (
            <section key={isoDay(weekDay)} className="calendar-week__day" aria-labelledby={`calendar-week-${isoDay(weekDay)}`}>
              <h3 id={`calendar-week-${isoDay(weekDay)}`} className="calendar-week__day-title">{longDay.format(weekDay)}</h3>
              <EventList events={events.filter(event => event.date === isoDay(weekDay))} onOpen={setOpened} />
            </section>
          ))}
        </section>
      )}

      {view === 'week' && !phone && (
        <div className="calendar-week">
          {events.some(event => event.allDay) && (
            <section className="calendar-week__allday" aria-labelledby="calendar-allday-title">
              <h2 id="calendar-allday-title" className="calendar-page__day">{t('calendar.allDayThisWeek')}</h2>
              <EventList events={events.filter(event => event.allDay)} onOpen={setOpened} withDay />
            </section>
          )}
          <WeekTimetable weekStart={isoDay(mondayOf(day))} label={t('calendar.weekLabel')} onWeekChange={(monday) => goTo(localDay(monday))}
            onItemSelect={(key) => setOpened(byKey.get(key))}
            items={events.filter(event => !event.allDay && event.startsAt).map(event => ({
              id: keyOf(event), title: event.title, start: event.startsAt as string, end: event.endsAt ?? undefined,
              // one line, so a lesson of an hour and a half still shows it whole
              details: [detailsOf(event, t).join(' · ')], color: TYPE_COLOR[event.type],
              tone: event.type === 'EVALUATION_SESSION' ? 'evaluation' : 'lesson',
            }))} />
        </div>
      )}

      {view === 'day' && (
        <section className="calendar-day" aria-labelledby="calendar-day-title">
          <div className="calendar-day__bar">
            <h2 id="calendar-day-title" className="calendar-page__day" aria-live="polite">{longDay.format(day)}</h2>
            <div className="calendar-day__nav">
              <IconButton icon={ChevronLeft} variant="ghost" size="sm" label={t('calendar.previousDay')} onClick={() => goTo(addDays(day, -1))} />
              <IconButton icon={ChevronRight} variant="ghost" size="sm" label={t('calendar.nextDay')} onClick={() => goTo(addDays(day, 1))} />
            </div>
          </div>
          {!empty && <EventList events={onDay} onOpen={setOpened} />}
        </section>
      )}

      {opened && <EventCard event={opened} role={role} onClose={() => setOpened(undefined)} />}
    </div>
  );
}
