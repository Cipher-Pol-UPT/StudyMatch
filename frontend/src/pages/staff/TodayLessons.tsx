import { useTranslation } from 'react-i18next';
import { getAcademicYears } from '../../api/academicYears';
import { getSchedule } from '../../api/schedules';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Chip, ChipGroup } from '../../studymatch-ui';
import { isoDay } from '../calendar/calendarPeriod';
import type { ScheduleEntryData, WeekDay } from '../../types/schedules';

// Sunday is 0, and the timetable has no weekend
const WEEKDAYS: (WeekDay | undefined)[] = [undefined, 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', undefined];
const pad = (n: number) => String(n).padStart(2, '0');

// today's lessons in the semester's published timetable, the earliest first; none without one
async function loadToday(): Promise<ScheduleEntryData[]> {
  const year = (await getAcademicYears())[0];
  const day = WEEKDAYS[new Date().getDay()];
  if (!year || !day) return [];
  const second = year.semesters?.semester2Start;
  const semester = second && isoDay(new Date()) >= second ? 2 : 1;
  const schedule = await getSchedule(year.startYear, semester, 'PUBLISHED');
  return schedule.entries.filter(entry => entry.day === day).sort((a, b) => a.start.localeCompare(b.start));
}

interface TodayLessonsProps {
  now: Date;
  // the lesson the page shows, to mark it
  editionId?: number;
  classSection: string;
  startsAt: string;
  onPick: (entry: ScheduleEntryData) => void;
}

// Remember the filters for daily tasks (#536): today's lessons, each picking its subject, class and lesson in one
// click. One that hasn't started can't be registered yet, so it shows without a click. Nothing to show, or a failure,
// leaves the row out and the page works as before
export function TodayLessons({ now, editionId, classSection, startsAt, onPick }: TodayLessonsProps) {
  const { t } = useTranslation();
  const today = useRemoteData('attendance-today', loadToday);
  const entries = today.data ?? [];
  if (entries.length === 0) return null;
  const clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return (
    <section className="attendance__today" aria-labelledby="attendance-today-title">
      <h2 id="attendance-today-title" className="attendance__today-title">{t('attendance.today')}</h2>
      <ChipGroup>
        {entries.map(entry => {
          const start = entry.start.slice(0, 5);
          const shown = entry.subjectEditionId === editionId && entry.classSection === classSection
            && startsAt.slice(0, 16) === `${isoDay(now)}T${start}`;
          return (
            <Chip key={`${entry.subjectEditionId}|${entry.classSection}|${entry.session}|${start}`} size="sm" selected={shown}
              disabled={start > clock} onClick={() => onPick(entry)}>
              {[`${start}–${entry.end.slice(0, 5)}`, entry.subject, entry.classSection, entry.room].join(' · ')}
            </Chip>
          );
        })}
      </ChipGroup>
    </section>
  );
}
