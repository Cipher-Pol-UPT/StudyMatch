import { CalendarClock, CalendarX2, RotateCcw, Save } from 'lucide-react';
import { useRef, useState, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { checkMyUnavailability, getMyUnavailability, saveMyUnavailability } from '../../../api/unavailability';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { Banner, Button, Card, ConfirmDialog, useFormFeedback, useToast } from '../../../studymatch-ui';
import { WEEKDAYS, type ClassInSlotData, type Weekday } from '../../../types/unavailability';
import { dayName, endOf, keysOf, SLOT_STARTS, slotKey, slotsOf } from './weekGrid';
import './availability.css';

// Availability (#343): the week a teacher can't teach, slot by slot. Nothing marked means available all week
export function AvailabilityPage() {
  const { t } = useTranslation();
  const loaded = useRemoteData('my-unavailability', getMyUnavailability);
  return (
    <div className="role-page availability">
      <header>
        <h1 className="sm-h2">{t('availability.title')}</h1>
        <p className="sm-caption">{t('availability.intro')}</p>
      </header>
      {loaded.loading || loaded.error !== undefined || !loaded.data ? (
        <DataLoadState error={loaded.error} retry={loaded.retry} />
      ) : (
        <WeekEditor saved={keysOf(loaded.data)} />
      )}
    </div>
  );
}

function WeekEditor({ saved: initial }: { saved: Set<string> }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const feedback = useFormFeedback();
  const [saved, setSaved] = useState(initial);
  const [marked, setMarked] = useState(initial);
  // the one cell reached with Tab; the arrows move it
  const [focus, setFocus] = useState({ day: 0, slot: 0 });
  // the classes the new slots fall on, waiting for the teacher to confirm (#661)
  const [moves, setMoves] = useState<ClassInSlotData[] | null>(null);
  const grid = useRef<HTMLTableElement>(null);
  const changed = marked.size !== saved.size || [...marked].some(key => !saved.has(key));
  const hours = marked.size / 2;
  // only 1 is singular: i18n's pt plural rules count 0.5 and 1.5 as one
  const hoursText = () => {
    if (marked.size === 0) return t('availability.allWeek');
    if (hours === 1) return t('availability.hour');
    return t('availability.hours', { hours: new Intl.NumberFormat(i18n.language).format(hours) });
  };

  const toggle = (day: Weekday, start: string) => setMarked(current => {
    const next = new Set(current);
    const key = slotKey(day, start);
    if (!next.delete(key)) next.add(key);
    return next;
  });

  function move(event: KeyboardEvent, day: number, slot: number) {
    const next = {
      ArrowLeft: { day: Math.max(0, day - 1), slot }, ArrowRight: { day: Math.min(WEEKDAYS.length - 1, day + 1), slot },
      ArrowUp: { day, slot: Math.max(0, slot - 1) }, ArrowDown: { day, slot: Math.min(SLOT_STARTS.length - 1, slot + 1) },
      Home: { day, slot: 0 }, End: { day, slot: SLOT_STARTS.length - 1 },
    }[event.key];
    if (!next) return;
    event.preventDefault();
    setFocus(next);
    grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${next.day}-${next.slot}"]`)?.focus();
  }

  // saving over a published class opens a move request for Staff, so the teacher sees which ones first
  async function check() {
    const classes = await checkMyUnavailability(slotsOf(marked));
    if (classes.length) setMoves(classes);
    else await save(0);
  }

  async function save(moved: number) {
    const answer = await saveMyUnavailability(slotsOf(marked));
    const keys = keysOf(answer);
    setSaved(keys);
    setMarked(keys);
    // not a count: the backend skips a class that already has an open request, and the check can't tell which
    toast.success(t(moved ? 'availability.savedWithMoves' : 'availability.saved'));
  }

  return (
    <Card className="availability__card">
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      <p className="sm-caption availability__summary" aria-live="polite">
        {hoursText()}
      </p>
      <div className="availability__scroll">
        <table ref={grid} className="availability__grid" aria-label={t('availability.grid')}>
          <thead>
            <tr>
              <th scope="col"><span className="sm-visually-hidden">{t('availability.time')}</span></th>
              {WEEKDAYS.map(day => (
                <th key={day} scope="col">
                  <span className="availability__day-long">{dayName(day, i18n.language)}</span>
                  <span className="availability__day-short" aria-hidden>{dayName(day, i18n.language, 'short')}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {SLOT_STARTS.map((start, slot) => (
              <tr key={start}>
                <th scope="row">{start.endsWith(':00') ? start : <span className="sm-visually-hidden">{start}</span>}</th>
                {WEEKDAYS.map((day, dayIndex) => {
                  const off = marked.has(slotKey(day, start));
                  return (
                    <td key={day}>
                      <button type="button" data-cell={`${dayIndex}-${slot}`} aria-pressed={off}
                        className="availability__slot" disabled={feedback.busy}
                        tabIndex={focus.day === dayIndex && focus.slot === slot ? 0 : -1}
                        aria-label={t('availability.slot', { day: dayName(day, i18n.language), start, end: endOf(start) })}
                        onClick={() => { setFocus({ day: dayIndex, slot }); toggle(day, start); }}
                        onKeyDown={event => move(event, dayIndex, slot)} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="availability__legend" aria-hidden>
        <li><i className="availability__slot" /> {t('availability.available')}</li>
        <li><i className="availability__slot" data-off /> {t('availability.unavailable')}</li>
      </ul>
      {changed && (
        <div className="availability__actions">
          <Button variant="secondary" icon={RotateCcw} disabled={feedback.busy} onClick={() => setMarked(saved)}>{t('common.cancel')}</Button>
          <Button icon={Save} loading={feedback.busy} onClick={() => void feedback.submit(check)}>{t('availability.save')}</Button>
        </div>
      )}
      {!changed && marked.size === 0 && <p className="availability__empty"><CalendarX2 size={16} aria-hidden /> {t('availability.hint')}</p>}
      <ConfirmDialog open={moves !== null} onClose={() => setMoves(null)} icon={CalendarClock}
        title={t('availability.movesTitle', { count: moves?.length ?? 0 })}
        confirmLabel={t('availability.movesConfirm')}
        onConfirm={() => save(moves?.length ?? 0)}
        description={t('availability.movesText', { count: moves?.length ?? 0 })}>
        <ul className="availability__moves" aria-label={t('availability.movesList')}>
          {moves?.map(move => (
            <li key={`${move.subjectEditionId}-${move.classSection}-${move.day}-${move.start}`}>
              <b>{move.subject} · {move.classSection}</b>
              <span>{dayName(move.day, i18n.language)}, {t('availability.movesTime', { start: move.start, end: move.end })}</span>
            </li>
          ))}
        </ul>
      </ConfirmDialog>
    </Card>
  );
}
