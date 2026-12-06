import { CalendarX } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRooms } from '../../api/rooms';
import { getClassSectionTimetable, getRoomTimetable, getTeachers, getTeacherTimetable } from '../../api/timetables';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { EmptyState, Segmented, Select, WeekTimetable, type TimetableItem } from '../../studymatch-ui';
import type { TimetableData } from '../../types/timetables';
import { subjectColor } from '../studyRooms/subjectColor';
import { useCurrentEdition } from './useCurrentEdition';
import './timetables.css';

type Kind = 'classSection' | 'teacher' | 'room';

const pad = (n: number) => String(n).padStart(2, '0');
// this week's Monday, or next week's on a weekend: publishing only makes lessons from then on, so a timetable
// published on a Sunday would open on a week that's over and empty (#648)
const firstWeek = () => {
  const today = new Date();
  const weekend = today.getDay() === 0 || today.getDay() === 6;
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + (weekend ? 7 : 0));
  return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`;
};

// the target is what the page picked, like class:12:T1, teacher:5 or room:3
function loadWeek(target: string, week: string): Promise<TimetableData | undefined> {
  const [kind, id, classSection] = target.split(':');
  if (kind === 'class') return getClassSectionTimetable(Number(id), classSection, week);
  if (kind === 'teacher') return getTeacherTimetable(Number(id), week);
  if (kind === 'room') return getRoomTimetable(Number(id), week);
  return Promise.resolve(undefined);
}

// what each view shows under the subject: a class section's teacher and room, a teacher's class and room, a room's class
function itemsOf(timetable: TimetableData, kind: Kind, evaluation: string): TimetableItem[] {
  const lessons = timetable.lessons.map(lesson => ({
    id: `lesson-${lesson.lessonId}`,
    title: `${lesson.subjectCode} · ${lesson.subject}`,
    details: kind === 'classSection' ? [lesson.teacher ?? '', lesson.room ?? '']
      : kind === 'teacher' ? [lesson.classSection, lesson.room ?? ''] : [lesson.classSection],
    start: lesson.startsAt, end: lesson.endsAt, color: subjectColor(lesson.subjectEditionId),
  }));
  const sessions = timetable.evaluationSessions.map(session => ({
    id: `session-${session.sessionId}`,
    title: `${session.subjectCode} · ${session.assignment}`,
    details: [evaluation],
    start: session.startsAt, end: session.endsAt, color: subjectColor(session.subjectEditionId), tone: 'evaluation' as const,
  }));
  return [...lessons, ...sessions];
}

// Staff → Timetables (#360): a week of a class section's, a teacher's or a room's published lessons
export function StaffTimetablesPage() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Kind>('classSection');
  const [week, setWeek] = useState(firstWeek);
  const current = useCurrentEdition();
  const teachers = useRemoteData('teachers', getTeachers);
  const rooms = useRemoteData('rooms', getRooms);
  const [teacherNumber, setTeacherNumber] = useState('');
  const [roomId, setRoomId] = useState('');

  const teacher = teachers.data?.find(item => String(item.number) === teacherNumber) ?? teachers.data?.[0];
  const activeRooms = (rooms.data ?? []).filter(room => room.active);
  const room = activeRooms.find(item => String(item.id) === roomId) ?? activeRooms[0];
  const { edition, section } = current;
  const options = kind === 'classSection' ? current.editions : kind === 'teacher' ? teachers : rooms;

  // nothing to load until there's something to pick
  const target = kind === 'classSection' ? (edition && section ? `class:${edition.id}:${section}` : '')
    : kind === 'teacher' ? (teacher ? `teacher:${teacher.number}` : '') : (room ? `room:${room.id}` : '');
  const load = useCallback(() => loadWeek(target, week), [target, week]);
  const timetable = useRemoteData(`${target}:${week}`, load);

  const label = kind === 'classSection' ? t('timetables.ofClassSection', { subject: edition?.subject.code, classSection: section })
    : kind === 'teacher' ? t('timetables.ofTeacher', { name: teacher?.name }) : t('timetables.ofRoom', { code: room?.code });

  return (
    <div className="role-page">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.timetables')}</h1>
        <p className="sm-caption">{t('timetables.intro')}</p>
      </header>
      <div className="timetables__pickers">
        <Segmented<Kind> label={t('timetables.show')} value={kind} onValueChange={setKind} options={[
          { value: 'classSection', label: t('timetables.classSection') },
          { value: 'teacher', label: t('timetables.teacher') },
          { value: 'room', label: t('timetables.room') },
        ]} />
        {kind === 'classSection' && edition && (
          <>
            <Select label={t('enrolments.edition')} value={String(edition.id)} onChange={event => current.setEditionId(event.target.value)}
              options={(current.editions.data ?? []).map(item => ({ value: String(item.id), label: `${item.subject.code} · ${item.subject.name}` }))} />
            <Select label={t('directory.class')} value={section} onChange={event => current.setClassSection(event.target.value)}
              options={edition.classSections.map(code => ({ value: code, label: code }))} />
          </>
        )}
        {kind === 'teacher' && teacher && (
          <Select label={t('timetables.teacher')} value={String(teacher.number)} onChange={event => setTeacherNumber(event.target.value)}
            options={(teachers.data ?? []).map(item => ({ value: String(item.number), label: item.name }))} />
        )}
        {kind === 'room' && room && (
          <Select label={t('timetables.room')} value={String(room.id)} onChange={event => setRoomId(event.target.value)}
            options={activeRooms.map(item => ({ value: String(item.id), label: `${item.code} · ${item.building}` }))} />
        )}
      </div>
      {options.loading || options.error !== undefined ? (
        <DataLoadState error={options.error} retry={options.retry} />
      ) : !target ? (
        <EmptyState icon={CalendarX} title={t(`timetables.nothingToPick.${kind}`)} />
      ) : timetable.error !== undefined ? (
        <DataLoadState error={timetable.error} retry={timetable.retry} />
      ) : (
        <WeekTimetable weekStart={week} onWeekChange={setWeek} label={label}
          items={timetable.data ? itemsOf(timetable.data, kind, t('timetables.evaluationSession')) : []}
          empty={timetable.data && <EmptyState icon={CalendarX} compact title={t('timetables.nothing')} body={t('timetables.nothingBody')} />} />
      )}
    </div>
  );
}
