import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, Select } from '../../studymatch-ui';
import { RoomType } from '../../types/enums';
import type { WeeklySession } from '../../types/subjects';

// the timetable's 30-minute slots, two to six in a row, and at most five sessions a week (#338)
const SESSION_LENGTHS = [60, 90, 120, 150, 180];
const MAX_WEEKLY_SESSIONS = 5;
const NEW_SESSION: WeeklySession = { minutes: 120, roomType: 'CLASSROOM' };

// 90 → 1h30, the way the timetable shows a length in both languages
const formatHours = (minutes: number) => `${Math.floor(minutes / 60)}h${minutes % 60 ? String(minutes % 60).padStart(2, '0') : ''}`;

interface SubjectWeeklyPlanProps {
  value: WeeklySession[];
  onChange: (sessions: WeeklySession[]) => void;
  error?: string;
  disabled?: boolean;
}

// the weekly plan of a subject (#339): its sessions, each with a length and a room type, and the hours they add up to
export function SubjectWeeklyPlan({ value, onChange, error, disabled }: SubjectWeeklyPlanProps) {
  const { t } = useTranslation();
  const total = value.reduce((sum, session) => sum + session.minutes, 0);
  const full = value.length >= MAX_WEEKLY_SESSIONS;
  const set = (index: number, patch: Partial<WeeklySession>) =>
    onChange(value.map((session, i) => (i === index ? { ...session, ...patch } : session)));

  return (
    <section className="sm-subject-degrees sm-subject-plan" aria-labelledby="subject-plan-title">
      <p id="subject-plan-title" className="sm-subject-degrees__title">{t('subjects.plan.title')}</p>
      <p className="sm-subject-degrees__hint">{t('subjects.plan.hint', { max: MAX_WEEKLY_SESSIONS })}</p>
      {error && <p role="alert" className="sm-subject-degrees__error">{error}</p>}
      {value.length === 0 && <p className="sm-subject-plan__empty">{t('subjects.plan.empty')}</p>}
      {value.map((session, index) => (
        <div key={index} className="sm-subject-plan__row">
          <Select label={t('subjects.plan.length', { number: index + 1 })} value={String(session.minutes)} disabled={disabled}
            onChange={(event) => set(index, { minutes: Number(event.target.value) })}
            options={SESSION_LENGTHS.map((minutes) => ({ value: String(minutes), label: formatHours(minutes) }))} />
          <Select label={t('subjects.plan.roomType', { number: index + 1 })} value={session.roomType} disabled={disabled}
            onChange={(event) => set(index, { roomType: event.target.value as RoomType })}
            options={RoomType.map((type) => ({ value: type, label: t(`campusRooms.types.${type}`) }))} />
          <IconButton icon={Trash2} variant="ghost" size="sm" disabled={disabled}
            label={t('subjects.plan.remove', { number: index + 1 })} onClick={() => onChange(value.filter((_, i) => i !== index))} />
        </div>
      ))}
      <div className="sm-subject-plan__foot">
        <Button type="button" variant="tinted" size="sm" icon={Plus} disabled={disabled || full}
          onClick={() => onChange([...value, NEW_SESSION])}>{t('subjects.plan.add')}</Button>
        <p className="sm-subject-plan__total" aria-live="polite">
          {full ? t('subjects.plan.full', { max: MAX_WEEKLY_SESSIONS, hours: formatHours(total) }) : t('subjects.plan.total', { hours: formatHours(total) })}
        </p>
      </div>
    </section>
  );
}
