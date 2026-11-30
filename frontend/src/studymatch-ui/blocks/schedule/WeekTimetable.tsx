import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import { Button, IconButton } from '../../components/button/Button';
import { cx } from '../../utils/cx';
import './schedule.css';

export interface TimetableItem {
  id: string;
  title: string;
  // the lines under the title, like the class, the teacher and the room
  details?: string[];
  start: string;
  // without it, like a lesson made by hand, the item takes an hour and shows its start alone
  end?: string;
  color?: string;
  // an evaluation session shows apart from the lessons
  tone?: 'lesson' | 'evaluation';
}

export interface WeekTimetableProps {
  // the week's Monday, yyyy-mm-dd
  weekStart: string;
  items: TimetableItem[];
  // without it the grid is a weekly template: no week to move through and no dates, only the weekdays
  onWeekChange?: (weekStart: string) => void;
  label: string;
  // shown above the grid when the week has nothing
  empty?: ReactNode;
  locale?: string;
  firstHour?: number;
  lastHour?: number;
  // makes each item a button that opens it, like an event of the calendar (#358)
  onItemSelect?: (id: string) => void;
}

// Monday to Friday, and the weekend only when the week has something on it, like an exam on a Saturday
const WEEKDAYS = 5;
const SLOT_MINUTES = 30;
const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDay = (iso: string) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
// minutes since midnight of a local date-time like 2026-11-30T09:00:00
const minutesOf = (dateTime: string) => +dateTime.slice(11, 13) * 60 + +dateTime.slice(14, 16);
const timeOf = (dateTime: string) => dateTime.slice(11, 16);
// the end of an item, an hour after its start when it has none, never past midnight
const endOf = (item: TimetableItem) => {
  if (item.end) return item.end;
  const minutes = Math.min(minutesOf(item.start) + 60, 24 * 60);
  return `${item.start.slice(0, 11)}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00`;
};

interface Placed { item: TimetableItem; lane: number; lanes: number }

// items that overlap share the day's width, each in its own lane
function placeDay(items: TimetableItem[]): Placed[] {
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start) || endOf(b).localeCompare(endOf(a)));
  const placed: Placed[] = [];
  let group: Placed[] = [];
  let groupEnd = '';
  const close = () => {
    const lanes = Math.max(1, ...group.map(entry => entry.lane + 1));
    group.forEach(entry => { entry.lanes = lanes; });
    placed.push(...group);
    group = [];
  };
  for (const item of sorted) {
    if (group.length > 0 && item.start >= groupEnd) close();
    const taken = new Set(group.filter(entry => endOf(entry.item) > item.start).map(entry => entry.lane));
    let lane = 0;
    while (taken.has(lane)) lane++;
    group.push({ item, lane, lanes: 1 });
    if (endOf(item) > groupEnd) groupEnd = endOf(item);
  }
  if (group.length > 0) close();
  return placed;
}

// a week of timed items by half hour, Monday to Friday; the weekend and the hours grow to fit an item outside them
export function WeekTimetable({ weekStart, items, onWeekChange, label, empty, locale = i18n.language, firstHour = 8, lastHour = 20, onItemSelect }: WeekTimetableProps) {
  useTranslation();
  const monday = localDay(weekStart);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const on = (day: Date) => items.some(item => item.start.startsWith(isoDay(day)));
  // a Sunday brings the Saturday too, so the days stay in a row
  const length = on(week[6]) ? 7 : on(week[5]) ? 6 : WEEKDAYS;
  const days = week.slice(0, length);
  const thisMonday = isoDay(mondayOf(new Date()));
  const today = onWeekChange ? isoDay(new Date()) : '';

  const shown = items.filter(item => days.some(day => item.start.startsWith(isoDay(day))));
  const from = Math.min(firstHour, ...shown.map(item => Math.floor(minutesOf(item.start) / 60)));
  const to = Math.max(lastHour, ...shown.map(item => Math.ceil(minutesOf(endOf(item)) / 60)));
  const slots = ((to - from) * 60) / SLOT_MINUTES;
  const row = (minutes: number) => Math.round((minutes - from * 60) / SLOT_MINUTES) + 2;

  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  const dayNumber = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const longWeekday = new Intl.DateTimeFormat(locale, { weekday: 'long' });
  const longDay = onWeekChange ? new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }) : longWeekday;
  const range = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  const rangeLabel = `${dayNumber.format(days[0])} – ${range.format(days[days.length - 1])}`;
  const move = (weeks: number) => onWeekChange?.(isoDay(addDays(monday, weeks * 7)));

  return (
    <section className="sm-timetable" aria-label={label}>
      {onWeekChange && <div className="sm-timetable__bar">
        <span className="sm-timetable__range" aria-live="polite">{rangeLabel}</span>
        <div className="sm-timetable__nav">
          <IconButton icon={ChevronLeft} variant="ghost" size="sm" label={i18n.t('ui.previous_week')} onClick={() => move(-1)} />
          <Button variant="secondary" size="sm" disabled={weekStart === thisMonday} onClick={() => onWeekChange?.(thisMonday)}>
            {i18n.t('ui.this_week')}
          </Button>
          <IconButton icon={ChevronRight} variant="ghost" size="sm" label={i18n.t('ui.next_week')} onClick={() => move(1)} />
        </div>
      </div>}
      {shown.length === 0 && empty && <div className="sm-timetable__empty">{empty}</div>}
      <div className="sm-timetable__grid" style={{ '--sm-timetable-slots': slots, '--sm-timetable-days': days.length } as CSSProperties}>
        <span className="sm-timetable__corner" aria-hidden />
        {days.map((day, i) => (
          <span key={isoDay(day)} className={cx('sm-timetable__day', isoDay(day) === today && 'is-today')}
            style={{ gridColumn: i + 2 }} aria-hidden>
            <b>{(onWeekChange ? weekday : longWeekday).format(day)}</b> {onWeekChange && dayNumber.format(day)}
          </span>
        ))}
        {Array.from({ length: to - from }, (_, h) => (
          <span key={h} className="sm-timetable__hour" style={{ gridRow: `${row((from + h) * 60)} / span 2` }} aria-hidden>
            {pad(from + h)}:00
          </span>
        ))}
        {days.map((day, i) => {
          const key = isoDay(day);
          const placed = placeDay(shown.filter(item => item.start.startsWith(key)));
          return (
            <ul key={key} className={cx('sm-timetable__column', key === today && 'is-today')} aria-label={longDay.format(day)}
              style={{ gridColumn: i + 2, gridRow: `2 / span ${slots}` }}>
              {placed.map(({ item, lane, lanes }) => {
                const slotsLong = row(minutesOf(endOf(item))) - row(minutesOf(item.start));
                // an hour or less: the time beside the title and the details on one line, so nothing is cut
                const short = slotsLong <= 2;
                const details = (item.details ?? []).filter(Boolean);
                const content = (
                  <>
                    <span className="sm-timetable__head">
                      <span className="sm-timetable__time">{item.end ? `${timeOf(item.start)} – ${timeOf(item.end)}` : timeOf(item.start)}</span>
                      <strong className="sm-timetable__title">{item.title}</strong>
                    </span>
                    {short ? details.length > 0 && <span className="sm-timetable__detail">{details.join(' · ')}</span>
                      : details.map(detail => <span key={detail} className="sm-timetable__detail">{detail}</span>)}
                  </>
                );
                return (
                <li key={item.id} title={[item.title, ...(item.details ?? []).filter(Boolean)].join('\n')} className={cx('sm-timetable__item', short && 'sm-timetable__item--short', item.tone === 'evaluation' && 'sm-timetable__item--evaluation')}
                  style={{
                    '--sm-timetable-color': item.color, top: `calc(${row(minutesOf(item.start)) - 2} * var(--sm-timetable-slot))`,
                    height: `calc(${slotsLong} * var(--sm-timetable-slot) - 4px)`,
                    left: `calc(${lane} * 100% / ${lanes} + 3px)`, width: `calc(100% / ${lanes} - 6px)`,
                  } as CSSProperties}>
                  {onItemSelect
                    ? <button type="button" className="sm-timetable__open" onClick={() => onItemSelect(item.id)}>{content}</button>
                    : content}
                </li>
                );
              })}
            </ul>
          );
        })}
      </div>
    </section>
  );
}
