import { CalendarOff, CalendarRange, CalendarX, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { addDayOff, editSemesters, getAcademicYears, getDaysOff, removeDayOff } from '../../api/academicYears';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Calendar, Card, Dialog, EmptyState, Table, useToast, type TableColumn } from '../../studymatch-ui';
import type { AcademicYearData, DayOffData, DayOffRequest, SemesterDatesData } from '../../types/academicYears';
import { DayOffForm } from './DayOffForm';
import { SemesterDatesForm } from './SemesterDatesForm';
import { StartYear } from './StartYear';
import { suggestedSemesters } from './semesterDates';
import './daysOff.css';

// yyyy-mm-dd as a local date, so a day doesn't move with the time zone
const localDate = (day: string) => new Date(`${day}T00:00:00`);
const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const byFirstDay = (a: DayOffData, b: DayOffData) => a.firstDay.localeCompare(b.firstDay);

// every day of each range, for the dots on the calendar
function datesOf(days: DayOffData[]) {
  return days.flatMap(day => {
    const dates: string[] = [];
    for (let date = localDate(day.firstDay); isoDay(date) <= day.lastDay; date.setDate(date.getDate() + 1)) dates.push(isoDay(date));
    return dates;
  });
}

// Staff → Academic year: starting the next year (#67), and the current one with its semesters (#335) and days
// without classes (#337)
export function StaffAcademicYearPage() {
  const { t } = useTranslation();
  const years = useRemoteData('academic-years', getAcademicYears);
  // the year with the dates saved here, newer than what was loaded
  const [edited, setEdited] = useState<AcademicYearData>();
  const loadedCurrent = years.data?.[0];
  const current = edited?.startYear === loadedCurrent?.startYear ? edited : loadedCurrent;

  return (
    <div className="role-page">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.academicYear')}</h1>
        {current && <p className="sm-caption">{t('daysOff.year', { from: current.startYear, to: current.startYear + 1 })}</p>}
      </header>
      {/* out of the load below, so reloading the years after starting one keeps its dialog */}
      <StartYear onStarted={years.retry} />
      {years.loading || years.error !== undefined ? (
        <DataLoadState error={years.error} retry={years.retry} />
      ) : current ? (
        <>
          <Semesters year={current} onSaved={setEdited} />
          <DaysOff year={current} />
        </>
      ) : (
        <EmptyState icon={CalendarX} title={t('daysOff.noYear')} body={t('daysOff.noYearBody')} />
      )}
    </div>
  );
}

// the current year's two semesters, with Edit; a year from before #334 has none yet and asks for them (#335)
function Semesters({ year, onSaved }: { year: AcademicYearData; onSaved: (year: AcademicYearData) => void }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const dayFormat = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const formatDay = (day: string) => dayFormat.format(localDate(day));
  const semesters = year.semesters;

  async function save(dates: SemesterDatesData) {
    const saved = await editSemesters(year.startYear, dates);
    onSaved(saved);
    setEditing(false);
    toast.success(t('semesters.saved'));
  }

  return (
    <Card className="semesters">
      <div className="days-off__head">
        <h2 className="sm-h4">{t('semesters.title')}</h2>
        <Button variant="secondary" icon={semesters ? Pencil : CalendarRange} onClick={() => setEditing(true)}>
          {t(semesters ? 'semesters.edit' : 'semesters.set')}
        </Button>
      </div>
      {semesters ? (
        <dl className="semesters__list">
          {([1, 2] as const).map(number => (
            <div key={number} className="semesters__item">
              <dt>{t('semesters.semester', { number })}</dt>
              <dd>{dayFormat.formatRange(localDate(semesters[`semester${number}Start`]), localDate(semesters[`semester${number}End`]))}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <Banner tone="warning">{t('semesters.none')}</Banner>
      )}
      <Dialog open={editing} onClose={() => setEditing(false)} title={t(semesters ? 'semesters.editTitle' : 'semesters.set')}
        description={t('semesters.hint', { from: formatDay(`${year.startYear}-09-01`), to: formatDay(`${year.startYear + 1}-08-31`) })}>
        {editing && (
          <SemesterDatesForm startYear={year.startYear} initial={semesters ?? suggestedSemesters(year.startYear)} formatDay={formatDay}
            submitLabel={t('semesters.save')} onSubmit={save} onCancel={() => setEditing(false)} />
        )}
      </Dialog>
    </Card>
  );
}

function DaysOff({ year }: { year: AcademicYearData }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const load = useCallback(() => getDaysOff(year.startYear), [year.startYear]);
  const loaded = useRemoteData(`days-off-${year.startYear}`, load);
  // added and removed here, on top of what was loaded
  const [added, setAdded] = useState<DayOffData[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [removing, setRemoving] = useState<number>();
  // the form, with the day picked on the calendar if there was one
  const [adding, setAdding] = useState<{ firstDay?: string }>();
  const semesters = year.semesters;
  const days = [...(loaded.data ?? []), ...added].filter(day => !removed.includes(day.id)).sort(byFirstDay);

  const dayFormat = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const formatDay = (day: string) => dayFormat.format(localDate(day));
  const formatDays = (day: DayOffData) =>
    day.firstDay === day.lastDay ? formatDay(day.firstDay) : dayFormat.formatRange(localDate(day.firstDay), localDate(day.lastDay));

  const retry = () => {
    setAdded([]);
    setRemoved([]);
    loaded.retry();
  };

  async function add(request: DayOffRequest) {
    const day = await addDayOff(year.startYear, request);
    setAdded(list => [...list, day]);
    setAdding(undefined);
    toast.success(t('daysOff.added', { days: formatDays(day) }));
  }

  async function remove(day: DayOffData) {
    setRemoving(day.id);
    try {
      await removeDayOff(year.startYear, day.id);
      setRemoved(list => [...list, day.id]);
      toast.success(t('daysOff.removed', { days: formatDays(day) }));
    } catch {
      toast.danger(t('common.unexpectedError'));
    } finally {
      setRemoving(undefined);
    }
  }

  const columns: TableColumn<DayOffData>[] = [
    { key: 'days', header: t('daysOff.days'), render: row => <span className="days-off__days">{formatDays(row)}</span> },
    { key: 'reason', header: t('daysOff.reason') },
    {
      key: 'actions', header: <span className="sm-visually-hidden">{t('ui.actions')}</span>, align: 'right',
      render: row => (
        <Button size="sm" variant="ghost" icon={Trash2} loading={removing === row.id} aria-label={t('daysOff.removeOf', { days: formatDays(row) })}
          onClick={() => void remove(row)}>
          {t('daysOff.remove')}
        </Button>
      ),
    },
  ];

  return (
    <Card className="days-off">
      <div className="days-off__head">
        <div>
          <h2 className="sm-h4">{t('daysOff.title')}</h2>
        </div>
        <Button icon={Plus} disabled={!semesters || loaded.loading} onClick={() => setAdding({})}>{t('daysOff.add')}</Button>
      </div>
      {!semesters ? (
        <Banner tone="info">{t('daysOff.noSemesters')}</Banner>
      ) : loaded.loading || loaded.error !== undefined ? (
        <DataLoadState error={loaded.error} retry={retry} />
      ) : (
        <div className="days-off__body">
          <Calendar className="days-off__calendar" min={localDate(semesters.semester1Start)} max={localDate(semesters.semester2End)}
            defaultMonth={monthToShow(semesters)} events={datesOf(days).map(date => ({ date, label: t('daysOff.title') }))}
            onValueChange={date => setAdding({ firstDay: isoDay(date) })} />
          <Table label={t('daysOff.title')} columns={columns} rows={days} rowKey={row => row.id}
            empty={<EmptyState icon={CalendarOff} compact title={t('daysOff.none')} body={t('daysOff.noneBody')} />} />
        </div>
      )}
      <Dialog open={adding !== undefined} onClose={() => setAdding(undefined)} title={t('daysOff.add')} description={t('daysOff.addHint')}>
        {adding && semesters && (
          <DayOffForm key={adding.firstDay ?? 'new'} from={semesters.semester1Start} to={semesters.semester2End} firstDay={adding.firstDay}
            formatDay={formatDay} onSubmit={add} onCancel={() => setAdding(undefined)} />
        )}
      </Dialog>
    </Card>
  );
}

// today's month while classes run, otherwise the first month of classes
function monthToShow(semesters: SemesterDatesData) {
  const today = isoDay(new Date());
  return today >= semesters.semester1Start && today <= semesters.semester2End ? undefined : localDate(semesters.semester1Start);
}
