import { CalendarPlus,Video } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError, type BackendError } from '../../../api/errors';
import type { FormFeedbackProps } from '../../../types/forms';
import { Avatar } from '../../components/avatar/Avatar';
import { Button } from '../../components/button/Button';
import { Select } from '../../components/field/Select';
import { Textarea } from '../../components/field/Textarea';
import { TextField } from '../../components/field/TextField';
import { NumberStepper } from '../../components/inputs/NumberStepper';
import { Banner } from '../../components/overlay/Banner';
import { Dialog } from '../../components/overlay/Dialog';
import { Checkbox } from '../../components/selection/Checkbox';
import { RadioGroup } from '../../components/selection/Radio';
import { Switch } from '../../components/selection/Switch';
import { useFormFeedback } from '../../utils/useFormFeedback';
import { StudyRoomCard,type StudyRoomCardProps } from './StudyRoomCard';
import { CAPACITY_RANGE,type StudyRoom,type StudyRoomActions,type StudyRoomPerson } from './model';

// times are local "2026-11-15T18:00", null when the date or the time is missing
export interface StudyRoomDraft {
  subjectId: number | null; startsAt: string | null; endsAt: string | null; capacity: number; link: string | null; description: string; open: boolean;
}
export interface CreateStudyRoomFormProps extends FormFeedbackProps {
  subjects: { id: number; name: string }[]; onSubmit: (draft: StudyRoomDraft) => Promise<void>; onCancel?: () => void; now?: Date;
  // editing a room (#50): its values filled in, the subject locked and its own Meet link, saved with Save changes
  room?: { subjectId: number; startsAt: string; endsAt: string; capacity: number; link: string | null; description: string | null; open: boolean };
  // the server can make the Meet link (#681): only then is it offered. false tells the tutor to paste one,
  // undefined (not known yet) says neither
  automaticLink?: boolean;
}
// the backend's codes about one field show under it, the rest (an overlap) in the banner at the top
const CODE_FIELDS = { STUDYROOM_IN_PAST: 'startsAt', STUDYROOM_ENDS_BEFORE_START: 'endsAt', CAPACITY_BELOW_PARTICIPANTS: 'capacity' } as const;
// the links the backend takes (CreateStudyRoomRequestDTO)
const MEET_LINK = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}(\?.*)?$/;
const dateInput = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export function CreateStudyRoomForm({ subjects, onSubmit, onCancel, now = new Date(), fieldErrors, room, automaticLink }: CreateStudyRoomFormProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback(fieldErrors, CODE_FIELDS);
  const [subjectId, setSubjectId] = useState(room ? String(room.subjectId) : subjects[0] ? String(subjects[0].id) : '');
  // the backend's times are local "2026-11-15T18:00:00"
  const [date, setDate] = useState(() => room ? room.startsAt.slice(0, 10) : dateInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)));
  const [from, setFrom] = useState(room ? room.startsAt.slice(11, 16) : '18:00');
  const [to, setTo] = useState(room ? room.endsAt.slice(11, 16) : '19:00');
  const [capacity, setCapacity] = useState(room?.capacity ?? 8);
  const [open, setOpen] = useState(room?.open ?? false);
  const [linkMode, setLinkMode] = useState<'auto' | 'own'>('own');
  const [link, setLink] = useState(room?.link ?? '');
  const [description, setDescription] = useState(room?.description ?? '');
  // what's wrong with the pasted link, said before sending and gone once it changes (#672). editing can leave it
  // empty, which makes a new one
  const [linkProblem, setLinkProblem] = useState<'empty' | 'notMeet' | null>(null);
  const at = (time: string) => date && time ? `${date}T${time}` : null;
  return <form className="sm-room-form" noValidate onSubmit={event => {
    event.preventDefault();
    if (linkMode === 'own') {
      // "or pick Create a Meet link" only where that choice shows; without Google the check below says it's needed
      const problem = link.trim() === '' ? (!room && automaticLink ? 'empty' : null) : MEET_LINK.test(link.trim()) ? null : 'notMeet';
      setLinkProblem(problem);
      if (problem) return;
    }
    void feedback.submit(async () => {
      // without Google an empty link can't become a new one, on create or edit, so it never reaches the backend (#681)
      if (automaticLink === false && !link.trim()) {
        throw { code: 'VALIDATION_FAILED', fieldErrors: [{ field: 'link', code: 'NOT_BLANK' }] } satisfies BackendError;
      }
      try {
        await onSubmit({ subjectId: subjectId ? Number(subjectId) : null, startsAt: at(from), endsAt: at(to),
          capacity, link: linkMode === 'auto' ? null : link.trim(), description: description.trim(), open });
      } catch (error) {
        // Google couldn't make it, so the tutor can paste one straight away
        if (isBackendError(error) && error.code === 'MEET_LINK_UNAVAILABLE') setLinkMode('own');
        throw error;
      }
    });
  }}>
    {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
    <Select label={t('fields.subject')} value={subjectId} hint={t(room ? 'rooms.subjectLocked' : 'rooms.subjectHint')} disabled={!!room || feedback.busy}
      error={feedback.fieldError('subjectId')} options={subjects.map(subject => ({ value: String(subject.id), label: subject.name }))}
      onChange={event => setSubjectId(event.target.value)} />
    <div className="sm-room-form__row">
      <TextField label={t('rooms.date')} type="date" value={date} min={dateInput(now)} disabled={feedback.busy}
        error={feedback.fieldError('startsAt')} onChange={event => setDate(event.target.value)} />
      <TextField label={t('rooms.start')} type="time" value={from} disabled={feedback.busy} onChange={event => setFrom(event.target.value)} />
      <TextField label={t('rooms.end')} type="time" value={to} disabled={feedback.busy}
        error={feedback.fieldError('endsAt')} onChange={event => setTo(event.target.value)} />
    </div>
    <div className="sm-room-form__box">
      <NumberStepper label={t('rooms.places')} hint={t('rooms.placesHint', CAPACITY_RANGE)} value={capacity} onValueChange={setCapacity}
        min={CAPACITY_RANGE.min} max={CAPACITY_RANGE.max} disabled={feedback.busy} error={feedback.fieldError('capacity')} />
    </div>
    <Switch checked={open} onCheckedChange={setOpen} disabled={feedback.busy}>
      {t('rooms.openToOtherStudents')}
    </Switch>
    {!room && automaticLink && <RadioGroup label={t('rooms.meetChoice')} variant="cards" orientation="horizontal" value={linkMode} disabled={feedback.busy}
      onValueChange={value => setLinkMode(value as 'auto' | 'own')} options={[
        { value: 'auto', label: t('rooms.meetAuto'), description: t('rooms.meetAutoHint') },
        { value: 'own', label: t('rooms.meetOwn'), description: t('rooms.meetOwnHint') }]} />}
    {/* the example is a hint, so the empty field never looks filled in (#672) */}
    {linkMode === 'own' && <TextField label={t('rooms.meetLink')} icon={Video} type="url" value={link}
      hint={automaticLink === false ? t('rooms.meetOwnOnly') : room && automaticLink ? t('rooms.meetLinkEmpty') : t('rooms.meetLinkExample')}
      disabled={feedback.busy}
      error={linkProblem ? t(linkProblem === 'empty' ? 'rooms.addLink' : 'rooms.useMeetLink') : feedback.fieldError('link')}
      onChange={event => { setLink(event.target.value); setLinkProblem(null); }} />}
    <Textarea label={t('fields.description')} optional showCount maxLength={500} placeholder={t('rooms.descriptionPlaceholder')} value={description}
      hint={t('rooms.descriptionHint')}
      disabled={feedback.busy} error={feedback.fieldError('description')} onChange={event => setDescription(event.target.value)} />
    <div className="sm-room-form__actions">
      {onCancel && <Button variant="secondary" onClick={onCancel} disabled={feedback.busy}>{t('common.cancel')}</Button>}
      <Button type="submit" icon={CalendarPlus} loading={feedback.busy}>{t(room ? 'rooms.save' : 'rooms.create')}</Button>
    </div>
  </form>;
}
export interface StudyRoomDetailsProps extends StudyRoomCardProps { onCancel?: (room: StudyRoom) => void; onConfirmAttendance?: (room: StudyRoom) => void }
export function StudyRoomDetails({ onCancel, onConfirmAttendance, ...props }: StudyRoomDetailsProps) {
  const { t } = useTranslation();
  return <div><StudyRoomCard {...props} />
    {props.canCancel && onCancel && <Button onClick={() => onCancel(props.room)}>{t('common.cancel')}</Button>}
    {props.canConfirmAttendance && onConfirmAttendance && <Button onClick={() => onConfirmAttendance(props.room)}>{t('rooms.attendance')}</Button>}
  </div>;
}
export interface StudyRoomBoardProps {
  rooms: StudyRoom[]; actions: Record<string, StudyRoomActions>;
  onJoin?: (room: StudyRoom) => void; onLeave?: (room: StudyRoom) => void; onEnter?: (room: StudyRoom) => void; onSelect?: (room: StudyRoom) => void;
}
export function StudyRoomBoard({ rooms, actions, ...callbacks }: StudyRoomBoardProps) {
  const { t } = useTranslation();
  return <section aria-label={t('rooms.title')}>{rooms.map(room => <StudyRoomCard key={room.id} room={room} {...actions[room.id]} {...callbacks} />)}</section>;
}
export interface ConfirmAttendanceDialogProps extends FormFeedbackProps {
  open: boolean; participants: StudyRoomPerson[]; onClose: () => void; onSubmit: (ids: string[]) => Promise<void>;
  // which room, e.g. "JUnit and regression tests · Wed, Dec 2 · 14:00–15:30"
  description?: ReactNode;
}
// the tutor ticks who came; the button says how many, and confirming nobody is allowed (#54)
export function ConfirmAttendanceDialog({ open, participants, onClose, onSubmit, description, fieldErrors }: ConfirmAttendanceDialogProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>([]);
  const feedback = useFormFeedback(fieldErrors);
  const tick = (id: string, checked: boolean) => setSelected(ids => checked ? [...ids, id] : ids.filter(other => other !== id));
  return <Dialog open={open} onClose={feedback.busy ? () => {} : onClose} title={t('rooms.attendance')} description={description} size="sm"
    footer={<>
      <Button variant="secondary" onClick={onClose} disabled={feedback.busy}>{t('common.cancel')}</Button>
      <Button loading={feedback.busy} onClick={() => void feedback.submit(() => onSubmit(selected))}>
        {t('rooms.confirmAttendees', { count: selected.length })}
      </Button>
    </>}>
    {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
    {participants.length === 0 && <p className="sm-attendance__none">{t('rooms.nobodyJoined')}</p>}
    <ul className="sm-attendance">
      {participants.map(person => <li key={person.id}>
        <Checkbox checked={selected.includes(person.id)} disabled={feedback.busy} onCheckedChange={checked => tick(person.id, checked)}>
          <span className="sm-attendance__person">
            {/* the name is right beside it, so the box is read once */}
            <span aria-hidden><Avatar name={person.name} src={person.avatarUrl} size={32} /></span>{person.name}
          </span>
        </Checkbox>
      </li>)}
    </ul>
    {feedback.fieldError('attendeeNumbers') && <p className="sm-attendance__error" role="alert">{feedback.fieldError('attendeeNumbers')}</p>}
  </Dialog>;
}
