import { CalendarPlus, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPresentations, planPresentations } from '../../api/sessions';
import { useStudentFormatting } from '../../hooks/useStudentFormatting';
import { Banner, Button, IconButton, Select, TextField, useFormFeedback } from '../../studymatch-ui';
import type { RoomData } from '../../types/rooms';
import type { EvaluationSessionData, PresentationPlanData, PresentationSlotData } from '../../types/sessions';
import { moveGroup, swapGroups, toPresentations } from './presentationPlan';

export interface PresentationsFormProps {
  editionId: number;
  assignmentId: number;
  rooms: RoomData[];
  onSaved: (sessions: EvaluationSessionData[]) => void;
  onCancel: () => void;
}

// key only keeps each row's inputs in place when one above is removed
interface PeriodRow { key: number; date: string; start: string; end: string }

// generate presentations (#356): periods, a room and the minutes per group make a preview, a slot per group in
// number order. The teacher drags a group, or swaps two, before saving. Only groups without a session get a slot
export function PresentationsForm({ editionId, assignmentId, rooms, onSaved, onCancel }: PresentationsFormProps) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const feedback = useFormFeedback();
  const [periods, setPeriods] = useState<PeriodRow[]>([{ key: 0, date: '', start: '', end: '' }]);
  const [added, setAdded] = useState(0);
  const [roomId, setRoomId] = useState('');
  const [minutes, setMinutes] = useState('');
  const [plan, setPlan] = useState<PresentationPlanData>();
  const [slots, setSlots] = useState<PresentationSlotData[]>([]);
  const [dragging, setDragging] = useState<number>();

  const ready = roomId !== '' && Number(minutes) > 0 && periods.every(period => period.date && period.start && period.end);
  const change = (key: number, field: 'date' | 'start' | 'end', value: string) =>
    setPeriods(current => current.map(period => period.key === key ? { ...period, [field]: value } : period));
  const addPeriod = () => {
    const key = added + 1;
    setAdded(key);
    setPeriods(current => [...current, { key, date: '', start: '', end: '' }]);
  };

  const preview = () => feedback.submit(async () => {
    const planned = await planPresentations(editionId, assignmentId, {
      periods: periods.map(({ date, start, end }) => ({ date, start, end })), roomId: Number(roomId), minutes: Number(minutes),
    });
    setPlan(planned);
    setSlots(planned.slots);
  });
  const save = () => feedback.submit(async () => {
    onSaved(await createPresentations(editionId, assignmentId, toPresentations(Number(roomId), slots)));
  });

  const time = (value: string) => value.slice(11, 16);
  const when = (slot: PresentationSlotData) =>
    t('sessions.when', { date: format.date(slot.startsAt.slice(0, 10)), start: time(slot.startsAt), end: time(slot.endsAt) });
  const drop = (to: number) => {
    if (dragging !== undefined) setSlots(current => moveGroup(current, dragging, to));
    setDragging(undefined);
  };

  if (plan) {
    const nothingLeft = plan.slots.length === 0 && plan.leftOver.length === 0;
    return (
      <div className="sessions__form">
        {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
        {nothingLeft && <p className="sm-caption">{t('presentations.nothingLeft')}</p>}
        {plan.leftOver.length > 0 && (
          <Banner tone="warning">
            {t('presentations.leftOver', { count: plan.leftOver.length, groups: plan.leftOver.join(', ') })}
          </Banner>
        )}
        {plan.skipped > 0 && <p className="sm-caption">{t('presentations.skipped', { count: plan.skipped })}</p>}
        {slots.length > 0 && (
          <>
            <p className="sm-caption">{t('presentations.reorderHint')}</p>
            <ol className="presentations__slots" aria-label={t('presentations.slots')}>
              {slots.map((slot, index) => (
                <li key={slot.startsAt} draggable={!feedback.busy}
                  className={dragging === index ? 'presentations__slot presentations__slot--dragging' : 'presentations__slot'}
                  onDragStart={() => setDragging(index)} onDragEnd={() => setDragging(undefined)}
                  onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); drop(index); }}>
                  <GripVertical size={16} aria-hidden className="presentations__grip" />
                  <div className="presentations__slot-text">
                    <span className="sm-num">{when(slot)}</span>
                    <strong>{t('groups.groupNumber', { number: slot.groupNumber })}</strong>
                    <span className="sm-caption">{slot.students.map(student => student.name).join(', ')}</span>
                  </div>
                  {slots.length > 1 && (
                    <Select value="" disabled={feedback.busy} containerClassName="presentations__swap" placeholder={t('presentations.swapWith')}
                      label={<span className="sm-visually-hidden">{t('presentations.swapWithOf', { number: slot.groupNumber })}</span>}
                      options={slots.filter((_, other) => other !== index)
                        .map(other => ({ value: String(other.groupId), label: t('groups.groupNumber', { number: other.groupNumber }) }))}
                      onChange={event => {
                        const other = slots.findIndex(item => String(item.groupId) === event.target.value);
                        if (other >= 0) setSlots(current => swapGroups(current, index, other));
                      }} />
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
        <div className="sessions__actions sm-dialog__actions">
          <Button variant="ghost" onClick={() => setPlan(undefined)} disabled={feedback.busy}>{t('presentations.back')}</Button>
          <Button icon={CalendarPlus} loading={feedback.busy} disabled={slots.length === 0} onClick={() => void save()}>
            {t('presentations.save', { count: slots.length })}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className="sessions__form" noValidate onSubmit={event => { event.preventDefault(); void preview(); }}>
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      <fieldset className="sessions__choices">
        <legend>{t('presentations.periods')}</legend>
        <p className="sm-caption">{t('presentations.periodsHint')}</p>
        {periods.map((period, index) => (
          <div key={period.key} className="presentations__period">
            <TextField label={t('sessions.date')} type="date" value={period.date} required disabled={feedback.busy}
              onChange={event => change(period.key, 'date', event.target.value)} />
            <TextField label={t('sessions.start')} type="time" value={period.start} required disabled={feedback.busy}
              onChange={event => change(period.key, 'start', event.target.value)} />
            <TextField label={t('sessions.end')} type="time" value={period.end} required disabled={feedback.busy}
              onChange={event => change(period.key, 'end', event.target.value)} />
            {periods.length > 1 && (
              <IconButton icon={Trash2} variant="ghost" label={t('presentations.removePeriod', { number: index + 1 })} disabled={feedback.busy}
                onClick={() => setPeriods(current => current.filter(item => item.key !== period.key))} />
            )}
          </div>
        ))}
        <div>
          <Button size="sm" variant="secondary" icon={Plus} disabled={feedback.busy} onClick={addPeriod}>{t('presentations.addPeriod')}</Button>
        </div>
      </fieldset>
      <div className="presentations__room">
        <Select label={t('presentations.room')} value={roomId} placeholder={t('presentations.pickRoom')} disabled={feedback.busy}
          options={rooms.map(room => ({ value: String(room.id), label: t('sessions.room', { code: room.code, building: room.building, capacity: room.capacity }) }))}
          onChange={event => setRoomId(event.target.value)} />
        <TextField label={t('presentations.minutes')} type="number" min={1} value={minutes} required disabled={feedback.busy}
          onChange={event => setMinutes(event.target.value)} />
      </div>
      {rooms.length === 0 && <p className="sm-caption">{t('sessions.noRooms')}</p>}
      <div className="sessions__actions sm-dialog__actions">
        <Button variant="ghost" onClick={onCancel} disabled={feedback.busy}>{t('common.cancel')}</Button>
        <Button type="submit" loading={feedback.busy} disabled={!ready}>{t('presentations.preview')}</Button>
      </div>
    </form>
  );
}
