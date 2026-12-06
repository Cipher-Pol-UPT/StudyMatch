import { CalendarClock, CalendarX2, RotateCcw, Save } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { checkMyUnavailability, getMyClasses, getMyUnavailability, saveMyUnavailability } from '../../../api/unavailability';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { LeaveGuard } from '../../../components/feedback/LeaveGuard';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { Banner, Button, Card, ConfirmDialog, useFormFeedback, useToast } from '../../../studymatch-ui';
import { WEEKDAYS, type ClassInSlotData, type Weekday } from '../../../types/unavailability';
import { classesOf, dayName, endOf, keysOf, SLOT_STARTS, slotKey, slotsOf } from './weekGrid';
import './availability.css';

// more than half of the week's 60 hours marked and the timetable may not fit (#662)
const BUSY_SLOTS = SLOT_STARTS.length * WEEKDAYS.length / 2;

// Availability (#343): the week a teacher can't teach, slot by slot. Nothing marked means available all week
export function AvailabilityPage() {
  const { t } = useTranslation();
  const loaded = useRemoteData('my-unavailability', getMyUnavailability);
  // asked next to the slots, not after them, so the class edges come with the grid
  const classes = useMyClasses();
  return (
    <div className="role-page availability">
      <header>
        <h1 className="sm-h2">{t('availability.title')}</h1>
        <p className="sm-caption">{t('availability.intro')}</p>
      </header>
      {loaded.loading || loaded.error !== undefined || !loaded.data ? (
        <DataLoadState error={loaded.error} retry={loaded.retry} />
      ) : (
        <WeekEditor saved={keysOf(loaded.data)} classes={classes} />
      )}
    </div>
  );
}

// the teacher's published classes in both semesters, since the slots count for the whole year (#662)
function useMyClasses() {
  const { t } = useTranslation();
  const loaded = useRemoteData('my-published-classes', getMyClasses);
  // only a hint: if it doesn't load, the grid works without it
  return useMemo(() => classesOf(loaded.data ?? [], item => `${item.subject} · ${item.classSection} · ${t('semesters.semester', { number: item.semester })}`),
    [loaded.data, t]);
}

function WeekEditor({ saved: initial, classes }: { saved: Set<string>; classes: Map<string, string> }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const feedback = useFormFeedback();
  const [saved, setSaved] = useState(initial);
  const [marked, setMarked] = useState(initial);
  // the one cell reached with Tab; the arrows move it
  const [focus, setFocus] = useState({ day: 0, slot: 0 });
  // dragging with the mouse marks or unmarks every slot it passes over, like the first one it pressed
  const drag = useRef<'mark' | 'unmark' | null>(null);
  // the slot the mouse just pressed, whose click that press already handled
  const pressed = useRef<string | null>(null);
  // the classes the new slots fall on, waiting for the teacher to confirm (#661)
  const [moves, setMoves] = useState<ClassInSlotData[] | null>(null);
  const grid = useRef<HTMLTableElement>(null);
  const changed = marked.size !== saved.size || [...marked].some(key => !saved.has(key));
  const hours = marked.size / 2;
  const number = new Intl.NumberFormat(i18n.language);
  // only 1 is singular: i18n's pt plural rules count 0.5 and 1.5 as one
  const hoursText = () => {
    if (marked.size === 0) return t('availability.allWeek');
    if (hours === 1) return t('availability.hour');
    return t('availability.hours', { hours: number.format(hours) });
  };

  useEffect(() => {
    const stop = () => { drag.current = null; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
    };
  }, []);

  // the same Set when nothing changes, so passing over slots already marked doesn't redraw the grid
  const set = (keys: string[], mark: boolean) => setMarked(current => {
    if (keys.every(key => current.has(key) === mark)) return current;
    const next = new Set(current);
    keys.forEach(key => (mark ? next.add(key) : next.delete(key)));
    return next;
  });
  const toggle = (day: Weekday, start: string) => set([slotKey(day, start)], !marked.has(slotKey(day, start)));
  // a day's name marks the whole day, or unmarks it when it's all marked already
  const dayKeys = (day: Weekday) => SLOT_STARTS.map(start => slotKey(day, start));
  const wholeDay = (day: Weekday) => dayKeys(day).every(key => marked.has(key));

  function press(event: PointerEvent, dayIndex: number, slot: number, day: Weekday, start: string) {
    pressed.current = null;
    if (event.pointerType !== 'mouse' || event.button !== 0 || feedback.busy) return;
    // the browser focuses the pressed slot, so Tab comes back to it even when the drag ends on another one
    setFocus({ day: dayIndex, slot });
    pressed.current = slotKey(day, start);
    drag.current = marked.has(slotKey(day, start)) ? 'unmark' : 'mark';
    set([slotKey(day, start)], drag.current === 'mark');
  }
  // a button released outside the window never sends pointerup here, so the drag also ends once it's up
  function pass(event: PointerEvent, day: Weekday, start: string) {
    if (drag.current && !(event.buttons & 1)) drag.current = null;
    if (drag.current) set([slotKey(day, start)], drag.current === 'mark');
  }
  // the mouse already did it on press. keyboard, touch, and a click with no press before it (some screen readers and
  // switch devices send those) toggle here
  function click(event: MouseEvent, dayIndex: number, slot: number, day: Weekday, start: string) {
    setFocus({ day: dayIndex, slot });
    const fromPress = pressed.current === slotKey(day, start);
    pressed.current = null;
    if (fromPress && event.detail > 0) return;
    toggle(day, start);
  }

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
    const hit = await checkMyUnavailability(slotsOf(marked));
    if (hit.length) setMoves(hit);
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
      {marked.size > BUSY_SLOTS && (
        <Banner tone="warning">{t('availability.busy', { hours: number.format(hours) })}</Banner>
      )}
      <p className="sm-caption availability__summary" aria-live="polite">
        {hoursText()}
      </p>
      <div className="availability__scroll">
        <table ref={grid} className="availability__grid" aria-label={t('availability.grid')}>
          <thead>
            <tr>
              <th scope="col"><span className="sm-visually-hidden">{t('availability.time')}</span></th>
              {WEEKDAYS.map(day => {
                const name = dayName(day, i18n.language);
                const all = wholeDay(day);
                return (
                  <th key={day} scope="col">
                    <button type="button" className="availability__day" disabled={feedback.busy}
                      aria-label={t(all ? 'availability.unmarkDay' : 'availability.markDay', { day: name })}
                      onClick={() => set(dayKeys(day), !all)}>
                      <span className="availability__day-long">{name}</span>
                      <span className="availability__day-short" aria-hidden>{dayName(day, i18n.language, 'short')}</span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {SLOT_STARTS.map((start, slot) => (
              <tr key={start}>
                <th scope="row">{start.endsWith(':00') ? start : <span className="sm-visually-hidden">{start}</span>}</th>
                {WEEKDAYS.map((day, dayIndex) => {
                  const off = marked.has(slotKey(day, start));
                  const lesson = classes.get(slotKey(day, start));
                  const label = t('availability.slot', { day: dayName(day, i18n.language), start, end: endOf(start) });
                  return (
                    <td key={day}>
                      <button type="button" data-cell={`${dayIndex}-${slot}`} aria-pressed={off}
                        className="availability__slot" data-class={lesson ? '' : undefined} disabled={feedback.busy}
                        tabIndex={focus.day === dayIndex && focus.slot === slot ? 0 : -1}
                        aria-label={lesson ? t('availability.slotWithClass', { slot: label, lesson }) : label}
                        title={lesson}
                        onPointerDown={event => press(event, dayIndex, slot, day, start)}
                        onPointerEnter={event => pass(event, day, start)}
                        onClick={event => click(event, dayIndex, slot, day, start)}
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
        {classes.size > 0 && <li><i className="availability__slot" data-class /> {t('availability.yourClass')}</li>}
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
      {/* not while saving: leaving then would hide the save's result, an error included */}
      <LeaveGuard when={changed && !feedback.busy} title={t('availability.leaveTitle')} text={t('availability.leaveText')}
        leave={t('availability.leave')} stay={t('availability.stay')} />
    </Card>
  );
}
