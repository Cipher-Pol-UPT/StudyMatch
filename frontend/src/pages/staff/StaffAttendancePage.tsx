import { CalendarClock } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAttendanceSheet, getHeldLessons } from '../../api/attendance';
import { isBackendError } from '../../api/errors';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { EmptyState, Select, TextField } from '../../studymatch-ui';
import type { HeldLessonData } from '../../types/attendance';
import type { ScheduleEntryData } from '../../types/schedules';
import { AttendanceSheet } from './AttendanceSheet';
import { TodayLessons } from './TodayLessons';
import { isoDay } from '../calendar/calendarPeriod';
import { CurrentEditionPage } from './CurrentEditionPage';
import { useCurrentEdition } from './useCurrentEdition';
import './attendance.css';

// a lesson that isn't on the schedule: its date and time are typed, as before #351
const OTHER = 'other';

// the backend may leave out zero seconds, so a lesson is its start to the minute
const minuteOf = (dateTime: string) => dateTime.slice(0, 16);

export function StaffAttendancePage() {
  const { t, i18n } = useTranslation();
  // opens on the subject and class taken last time (#536)
  const current = useCurrentEdition('sm-attendance-class');
  const [now] = useState(() => new Date());
  const { editions, edition, section } = current;
  const [choice, setChoice] = useState('');
  const [date, setDate] = useState(() => isoDay(new Date()));
  const [time, setTime] = useState('');
  // lessons saved on this page, marked without loading the list again
  const [savedHere, setSavedHere] = useState<string[]>([]);

  const editionId = edition && section ? edition.id : undefined;
  const loadLessons = useCallback(() => editionId ? getHeldLessons(editionId, section) : Promise.resolve([]), [editionId, section]);
  const lessons = useRemoteData(`lessons|${editionId}|${section}`, loadLessons);
  const list = lessons.data ?? [];
  // the newest lesson until Staff picks another, Other time when the class has none
  const picked = list.find(lesson => minuteOf(lesson.startsAt) === choice);
  const other = choice === OTHER || (lessons.data !== undefined && list.length === 0);
  const lesson = other ? undefined : picked ?? list[0];
  const startsAt = lesson ? lesson.startsAt : other && date && time ? `${date}T${time}:00` : '';
  const lessonId = editionId !== undefined && startsAt ? editionId : undefined;

  // nothing to load until the whole lesson is chosen
  const load = useCallback(() => lessonId ? getAttendanceSheet(lessonId, section, startsAt) : Promise.resolve(null), [lessonId, section, startsAt]);
  const sheet = useRemoteData(`${lessonId}|${section}|${startsAt}`, load);
  const future = isBackendError(sheet.error) && sheet.error.code === 'LESSON_IN_FUTURE';

  const day = new Intl.DateTimeFormat(i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  const labelOf = (held: HeldLessonData) => {
    const recorded = held.recorded || savedHere.includes(minuteOf(held.startsAt));
    // an extra lesson only has its start
    const time = held.endsAt ? `${held.startsAt.slice(11, 16)}–${held.endsAt.slice(11, 16)}` : held.startsAt.slice(11, 16);
    return [`${day.format(new Date(held.startsAt))}, ${time}`,
      held.room ?? t('attendance.extraLesson'), recorded ? t('attendance.registered') : ''].filter(Boolean).join(' · ');
  };
  const changeClass = (change: () => void) => {
    change();
    setChoice('');
  };
  // one of today's lessons: its subject, its class and that lesson
  const pickToday = (entry: ScheduleEntryData) => {
    current.setEditionId(String(entry.subjectEditionId));
    current.setClassSection(entry.classSection);
    setChoice(`${isoDay(now)}T${entry.start.slice(0, 5)}`);
  };

  return (
    <CurrentEditionPage title={t('workspace.sections.attendance')} intro={t('attendance.intro')} emptyBody={t('attendance.noEditionsBody')} current={current}>
      {chosen => (
        <div className="attendance">
          <TodayLessons now={now} editionId={editionId} classSection={section} startsAt={startsAt} onPick={pickToday} />
          <div className="attendance__lesson">
            <Select label={t('directory.subject')} value={String(chosen.id)} onChange={event => changeClass(() => current.setEditionId(event.target.value))}
              options={(editions.data ?? []).map(item => ({ value: String(item.id), label: `${item.subject.code} · ${item.subject.name}` }))} />
            <Select label={t('directory.class')} value={section} onChange={event => changeClass(() => current.setClassSection(event.target.value))}
              options={chosen.classSections.map(code => ({ value: code, label: code }))} />
            {list.length > 0 && (
              <Select containerClassName="attendance__wide" label={t('attendance.lesson')} value={other ? OTHER : minuteOf(lesson?.startsAt ?? '')}
                onChange={event => setChoice(event.target.value)}
                options={[...list.map(held => ({ value: minuteOf(held.startsAt), label: labelOf(held) })), { value: OTHER, label: t('attendance.otherTime') }]} />
            )}
            {other && (
              <>
                <TextField label={t('rooms.date')} type="date" value={date} onChange={event => setDate(event.target.value)}
                  error={future ? t('errors.LESSON_IN_FUTURE') : undefined} />
                <TextField label={t('rooms.start')} type="time" value={time} onChange={event => setTime(event.target.value)} />
              </>
            )}
          </div>
          {lessons.loading || lessons.error !== undefined ? (
            <DataLoadState error={lessons.error} retry={lessons.retry} />
          ) : !lessonId ? (
            <EmptyState icon={CalendarClock} title={t('attendance.chooseLesson')}
              body={t(list.length === 0 ? 'attendance.noLessonsBody' : 'attendance.chooseLessonBody')} />
          ) : future ? null : sheet.loading || sheet.error !== undefined || !sheet.data ? (
            <DataLoadState error={sheet.error} retry={sheet.retry} />
          ) : (
            <AttendanceSheet key={`${lessonId}|${section}|${startsAt}`} editionId={lessonId} subject={chosen.subject.name} sheet={sheet.data}
              onSaved={saved => setSavedHere(starts => [...starts, minuteOf(saved)])} />
          )}
        </div>
      )}
    </CurrentEditionPage>
  );
}
