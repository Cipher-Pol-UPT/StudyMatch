import { CalendarClock, Plus, Presentation } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOutletContext, useParams } from 'react-router-dom';
import { isBackendError } from '../../api/errors';
import { getGradeSheet } from '../../api/grades';
import { getGroups } from '../../api/groups';
import { getRooms } from '../../api/rooms';
import { getSessions, moveToSession } from '../../api/sessions';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { useStudentFormatting } from '../../hooks/useStudentFormatting';
import { Banner, Button, Card, Dialog, EmptyState, Select, StatusPill, Table, useToast, type TableColumn } from '../../studymatch-ui';
import type { AssignmentSessionsData, EvaluationSessionData, SessionStudentData } from '../../types/sessions';
import type { SubjectEditionData } from '../../types/studentDirectory';
import { PresentationsForm } from './PresentationsForm';
import { SessionForm } from './SessionForm';
import './assignments.css';
import './sessions.css';

// schedule evaluation sessions (#354): the sessions by time, who still has none, adding one and moving students
// between them. Every student needs exactly one (GR14)
export function TeacherSessionsPage() {
  const edition = useOutletContext<SubjectEditionData>();
  const { assignmentId } = useParams();
  const id = Number(assignmentId);
  const { t } = useTranslation();
  const toast = useToast();
  const format = useStudentFormatting();
  // the assignment comes from the grade sheet like on the Assignments tab; groups only for group work, and only the
  // published ones, since students don't know the drafts
  const load = useCallback(async () => {
    const [sheet, sessions, rooms] = await Promise.all([getGradeSheet(edition.id), getSessions(edition.id, id), getRooms()]);
    const assignment = sheet.assignments.find(item => item.id === id);
    if (!assignment) throw { code: 'NOT_FOUND' };
    const groups = assignment.groupWork ? (await getGroups(edition.id, id)).published : [];
    return { assignment, sessions, rooms: rooms.filter(room => room.active), groups };
  }, [edition.id, id]);
  const loaded = useRemoteData(`sessions:${edition.id}:${id}`, load);
  // what changed on this page since loading
  const [changed, setChanged] = useState<AssignmentSessionsData>();
  const [adding, setAdding] = useState(false);
  // generate presentations (#356)
  const [presenting, setPresenting] = useState(false);
  const [openId, setOpenId] = useState<number>();
  const [moving, setMoving] = useState<number>();
  const [error, setError] = useState<string>();

  const message = (caught: unknown) => isBackendError(caught) ? t(`errors.${caught.code}`, caught.params ?? {}) : t('common.unexpectedError');
  const time = (value: string) => value.slice(11, 16);
  const when = (session: EvaluationSessionData) =>
    t('sessions.when', { date: format.date(session.startsAt.slice(0, 10)), start: time(session.startsAt), end: time(session.endsAt) });

  async function saved(text = t('sessions.saved')) {
    setAdding(false);
    setPresenting(false);
    toast.success(text);
    try {
      setChanged(await getSessions(edition.id, id));
    } catch (caught) {
      setError(message(caught));
    }
  }

  async function move(student: SessionStudentData, sessionId: number) {
    setMoving(student.number);
    setError(undefined);
    try {
      setChanged(await moveToSession(edition.id, id, student.number, sessionId));
      toast.success(t('sessions.moved', { name: student.name }));
    } catch (caught) {
      setError(message(caught));
    } finally {
      setMoving(undefined);
    }
  }

  if (loaded.loading || loaded.error !== undefined || !loaded.data) {
    return <DataLoadState error={loaded.error} retry={loaded.retry} />;
  }
  const { assignment, rooms, groups } = loaded.data;
  const { sessions, withoutSession } = changed ?? loaded.data.sessions;
  const open = sessions.find(session => session.id === openId);
  // only these take students
  const upcoming = sessions.filter(session => !session.started);

  // a select of the sessions that haven't started, but the student's own
  const moveSelect = (student: SessionStudentData, from: number | null, label: string) => (
    <Select value="" disabled={moving !== undefined} containerClassName="sessions__move" placeholder={label}
      label={<span className="sm-visually-hidden">{t(from === null ? 'sessions.addToOf' : 'sessions.moveToOf', { name: student.name })}</span>}
      options={upcoming.filter(session => session.id !== from).map(session => ({ value: String(session.id), label: `${when(session)} · ${session.room}` }))}
      onChange={event => { if (event.target.value) void move(student, Number(event.target.value)); }} />
  );

  const columns: TableColumn<EvaluationSessionData>[] = [
    { key: 'date', header: t('sessions.date'), render: row => format.date(row.startsAt.slice(0, 10)) },
    { key: 'time', header: t('sessions.time'), render: row => `${time(row.startsAt)}–${time(row.endsAt)}` },
    { key: 'room', header: t('sessions.roomColumn'), render: row => row.room },
    {
      key: 'students', header: t('sessions.students'), align: 'right',
      render: row => <span className="sm-num">{t('sessions.ofCapacity', { count: row.students.length, capacity: row.capacity })}</span>,
    },
    {
      key: 'actions', header: <span className="sm-visually-hidden">{t('ui.actions')}</span>, align: 'right',
      render: row => (
        <span className="sessions__row-actions">
          {row.started && <StatusPill size="sm">{t('sessions.started')}</StatusPill>}
          <Button size="sm" variant="secondary" aria-label={t('sessions.openOf', { when: when(row), room: row.room })}
            onClick={() => setOpenId(row.id)}>{t('sessions.open')}</Button>
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="assignments__head">
        <div>
          <h2 className="sm-title">{t('sessions.title', { name: assignment.name })}</h2>
          <p className="sm-caption">{t('sessions.intro')}</p>
        </div>
        <div className="sessions__head-actions">
          {groups.length > 0 && (
            <Button variant="secondary" icon={Presentation} onClick={() => setPresenting(true)}>{t('presentations.generate')}</Button>
          )}
          <Button icon={Plus} onClick={() => setAdding(true)}>{t('sessions.add')}</Button>
        </div>
      </div>
      {error && <Banner tone="danger">{error}</Banner>}
      {withoutSession.length > 0 && (
        <Card className="sessions__without" title={t('sessions.withoutSession', { count: withoutSession.length })}
          description={upcoming.length > 0 ? t('sessions.withoutSessionHint') : t('sessions.withoutSessionAdd')}>
          <ul className="sessions__students">
            {withoutSession.map(student => (
              <li key={student.number}>
                <span>{t('sessions.student', { name: student.name, number: student.number, classSection: student.classSection })}</span>
                {upcoming.length > 0 && moveSelect(student, null, t('sessions.addTo'))}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {sessions.length === 0 ? (
        <EmptyState icon={CalendarClock} title={t('sessions.none')} body={t('sessions.noneBody')} />
      ) : (
        <Table label={t('sessions.list')} columns={columns} rows={sessions} rowKey={row => row.id} />
      )}
      <Dialog open={adding} onClose={() => setAdding(false)} size="lg" title={t('sessions.add')} description={assignment.name}>
        {adding && (
          <SessionForm editionId={edition.id} assignmentId={id} classSections={edition.classSections} groups={groups}
            withoutSession={withoutSession} rooms={rooms} onSaved={() => void saved()} onCancel={() => setAdding(false)} />
        )}
      </Dialog>
      <Dialog open={presenting} onClose={() => setPresenting(false)} size="xl" title={t('presentations.generate')} description={assignment.name}>
        {presenting && (
          <PresentationsForm editionId={edition.id} assignmentId={id} rooms={rooms}
            onSaved={created => void saved(t('presentations.saved', { count: created.length }))} onCancel={() => setPresenting(false)} />
        )}
      </Dialog>
      <Dialog open={open !== undefined} onClose={() => setOpenId(undefined)} title={open ? when(open) : ''}
        description={open && t('sessions.roomOf', { room: open.room, count: open.students.length, capacity: open.capacity })}>
        {open && (
          <ul className="sessions__students">
            {open.students.map(student => (
              <li key={student.number}>
                <span>{t('sessions.student', { name: student.name, number: student.number, classSection: student.classSection })}</span>
                {!open.started && upcoming.length > 1 && moveSelect(student, open.id, t('sessions.moveTo'))}
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </>
  );
}
