import { CalendarPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkSessions, createSessions } from '../../api/sessions';
import { getMyUnavailability } from '../../api/unavailability';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Checkbox, Select, TextField, useFormFeedback } from '../../studymatch-ui';
import type { GroupData } from '../../types/groups';
import type { RoomData } from '../../types/rooms';
import type { EvaluationSessionData, LessonOverlapData, SessionRequest, SessionStudentData } from '../../types/sessions';
import { blockedOn, FIRST_TIME, firstClash, HALF_HOURS, LAST_TIME, weekdayOf } from './sessionTimes';

export interface SessionFormProps {
  editionId: number;
  assignmentId: number;
  classSections: string[];
  // the published groups, for group work; empty otherwise
  groups: GroupData[];
  // one by one: only the students who don't have a session yet
  withoutSession: SessionStudentData[];
  rooms: RoomData[];
  onSaved: (sessions: EvaluationSessionData[]) => void;
  onCancel: () => void;
}

// add a session (#354): one or more rooms at the same time, the students split across them in number order. Lessons
// it overlaps only warn (GR14), the rest the backend refuses
export function SessionForm({ editionId, assignmentId, classSections, groups, withoutSession, rooms, onSaved, onCancel }: SessionFormProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback([], {
    SESSION_ENDS_BEFORE_START: 'end', SESSION_IN_PAST: 'date', SESSION_OUTSIDE_HOURS: 'date', TEACHER_UNAVAILABLE: 'start',
  });
  // your Can't teach slots, marked on the times of the day picked (#663). without them nothing is marked and the
  // backend still refuses the slot
  const unavailability = useRemoteData('my-unavailability', getMyUnavailability);
  const [date, setDate] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [roomIds, setRoomIds] = useState<number[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [groupIds, setGroupIds] = useState<number[]>([]);
  const [numbers, setNumbers] = useState<number[]>([]);
  // the lessons the last check found; changing anything asks again
  const [overlaps, setOverlaps] = useState<LessonOverlapData[]>();
  const capacity = rooms.filter(room => roomIds.includes(room.id)).reduce((sum, room) => sum + room.capacity, 0);
  const nobody = classes.length + groupIds.length + numbers.length === 0;
  const blocked = blockedOn(date, unavailability.data ?? []);
  const timeOptions = (times: string[]) => times.map(time => ({
    value: time, label: blocked.includes(time) ? t('sessions.cantTeachAt', { time }) : time,
  }));

  function toggle<T>(set: (update: (current: T[]) => T[]) => void, value: T, on: boolean) {
    setOverlaps(undefined);
    set(current => on ? [...current, value] : current.filter(item => item !== value));
  }
  const edit = (set: (value: string) => void) => (value: string) => { setOverlaps(undefined); set(value); };

  const session = (): SessionRequest => ({ date, start, end, roomIds, classSections: classes, groupIds, studentNumbers: numbers });
  const save = (anyway: boolean) => feedback.submit(async () => {
    // the cases the form can see, refused before asking, with the backend's own codes and messages
    if (!weekdayOf(date)) throw { code: 'SESSION_OUTSIDE_HOURS' };
    const clash = firstClash(start, end, blocked);
    if (clash) throw { code: 'TEACHER_UNAVAILABLE', params: { day: weekdayOf(date), start: clash } };
    if (!anyway) {
      const found = await checkSessions(editionId, assignmentId, session());
      if (found.length > 0) {
        setOverlaps(found);
        return;
      }
    }
    onSaved(await createSessions(editionId, assignmentId, session()));
  });

  return (
    <form className="sessions__form" noValidate onSubmit={event => { event.preventDefault(); void save(false); }}>
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      <div className="sessions__times">
        <TextField label={t('sessions.date')} type="date" value={date} required disabled={feedback.busy}
          error={feedback.fieldError('date')} onChange={event => edit(setDate)(event.target.value)} />
        {/* on the hour or half hour only (#663) */}
        <Select label={t('sessions.start')} value={start} required disabled={feedback.busy} placeholder="--:--"
          options={timeOptions(HALF_HOURS.filter(time => time !== LAST_TIME))}
          error={feedback.fieldError('start')} onChange={event => edit(setStart)(event.target.value)} />
        <Select label={t('sessions.end')} value={end} required disabled={feedback.busy} placeholder="--:--"
          options={timeOptions(HALF_HOURS.filter(time => time !== FIRST_TIME))}
          error={feedback.fieldError('end')} onChange={event => edit(setEnd)(event.target.value)} />
      </div>
      {blocked.length > 0 && (
        <p className="sm-caption">{t('sessions.cantTeachThatDay', { times: blocked.join(', ') })}</p>
      )}
      <fieldset className="sessions__choices">
        <legend>{t('sessions.rooms')}</legend>
        <p className="sm-caption">{roomIds.length > 1 ? t('sessions.roomsSplit', { capacity }) : t('sessions.roomsHint')}</p>
        {rooms.length === 0 && <p className="sm-caption">{t('sessions.noRooms')}</p>}
        {rooms.map(room => (
          <Checkbox key={room.id} checked={roomIds.includes(room.id)} disabled={feedback.busy}
            onCheckedChange={on => toggle(setRoomIds, room.id, on)}>
            {t('sessions.room', { code: room.code, building: room.building, capacity: room.capacity })}
          </Checkbox>
        ))}
      </fieldset>
      <fieldset className="sessions__choices">
        <legend>{t('sessions.who')}</legend>
        <p className="sm-caption">{t('sessions.whoHint')}</p>
        {classSections.map(section => (
          <Checkbox key={section} checked={classes.includes(section)} disabled={feedback.busy}
            onCheckedChange={on => toggle(setClasses, section, on)}>
            {t('sessions.classSection', { classSection: section })}
          </Checkbox>
        ))}
        {groups.map(group => (
          <Checkbox key={group.id} checked={groupIds.includes(group.id)} disabled={feedback.busy}
            description={group.members.map(member => member.name).join(', ')}
            onCheckedChange={on => toggle(setGroupIds, group.id, on)}>
            {t('groups.groupNumber', { number: group.number })}
          </Checkbox>
        ))}
        {withoutSession.map(student => (
          <Checkbox key={student.number} checked={numbers.includes(student.number)} disabled={feedback.busy}
            onCheckedChange={on => toggle(setNumbers, student.number, on)}>
            {t('sessions.student', { name: student.name, number: student.number, classSection: student.classSection })}
          </Checkbox>
        ))}
      </fieldset>
      {overlaps && (
        <Banner tone="warning">
          <p>{t('sessions.overlaps', { count: new Set(overlaps.map(overlap => overlap.number)).size })}</p>
          <ul className="sessions__overlaps">
            {overlaps.map(overlap => (
              <li key={`${overlap.number}-${overlap.startsAt}`}>
                {t('sessions.overlap', {
                  name: overlap.name, number: overlap.number, subject: overlap.subject, classSection: overlap.classSection,
                  start: overlap.startsAt.slice(11, 16), end: overlap.endsAt.slice(11, 16),
                })}
              </li>
            ))}
          </ul>
        </Banner>
      )}
      <div className="sessions__actions sm-dialog__actions">
        <Button variant="ghost" onClick={onCancel} disabled={feedback.busy}>{t('common.cancel')}</Button>
        {overlaps ? (
          <Button icon={CalendarPlus} loading={feedback.busy} onClick={() => void save(true)}>{t('sessions.saveAnyway')}</Button>
        ) : (
          <Button type="submit" icon={CalendarPlus} loading={feedback.busy} disabled={!date || !start || !end || roomIds.length === 0 || nobody}>
            {t('sessions.save')}
          </Button>
        )}
      </div>
    </form>
  );
}
