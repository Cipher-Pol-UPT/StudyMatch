import { CalendarCog, CircleCheck, RefreshCw, Send, Sparkles, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { getAcademicYears } from '../../api/academicYears';
import { isBackendError } from '../../api/errors';
import { generateSchedule, getGeneration, getLatestGeneration, getSchedule, getScheduleCheck, publishSchedule } from '../../api/schedules';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Card, ConfirmDialog, DOMAIN_STATUS, EmptyState, Segmented, Select, Spinner, StatusPill, WeekTimetable, useToast, type TimetableItem } from '../../studymatch-ui';
import type { ScheduleData, ScheduleEntryData, ScheduleGenerationData, ScheduleProblemData } from '../../types/schedules';
import { subjectColor } from '../studyRooms/subjectColor';
import { MoveRequests } from './MoveRequests';
import './generateSchedule.css';

type View = 'studentSet' | 'teacher' | 'room';
type Semester = 1 | 2;

const POLL_MILLIS = 2000;
const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];
// any Monday: a draft has weekdays and times, the grid only needs a week to put them in
const TEMPLATE_MONDAY = '2024-01-01';
const dateOf = (day: string) => `2024-01-0${DAYS.indexOf(day) + 1}`;
const notFound = (error: unknown) => isBackendError(error) && error.code === 'NOT_FOUND';
const setKey = (entry: ScheduleEntryData, index: number) =>
  `${entry.studentSets[index].degreeId}|${entry.studentSets[index].curricularYear}|${entry.studentSets[index].classSection}`;

const scheduleOrNull = (startYear: number, semester: number, status: 'DRAFT' | 'PUBLISHED') =>
  getSchedule(startYear, semester, status).catch((error: unknown) => {
    if (notFound(error)) return null;
    throw error;
  });

// the draft if there is one, otherwise the published timetable, or null when the semester has neither.
// replacing says if publishing the draft would replace a published one (#348)
async function loadSchedule(startYear: number, semester: number): Promise<{ schedule: ScheduleData; replacing: boolean } | null> {
  const [draft, published] = await Promise.all([scheduleOrNull(startYear, semester, 'DRAFT'), scheduleOrNull(startYear, semester, 'PUBLISHED')]);
  if (draft) return { schedule: draft, replacing: published !== null };
  return published && { schedule: published, replacing: false };
}

// Staff → Schedule (#346): check what's missing, generate a semester's timetable, look at the draft and publish it (#348).
// the teachers' move requests are under it (#350)
export function StaffSchedulePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const years = useRemoteData('academic-years', getAcademicYears);
  const year = years.data?.[0];
  const navigate = useNavigate();
  // the semester we're in until Staff picks one
  const [chosen, setChosen] = useState<Semester>();
  const second = year?.semesters?.semester2Start;
  const semester: Semester = chosen ?? (second && new Date().toISOString().slice(0, 10) >= second ? 2 : 1);
  // goes up after a run, so the checklist and the timetable load again
  const [version, setVersion] = useState(0);
  const [run, setRun] = useState<ScheduleGenerationData | null>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [view, setView] = useState<View>('studentSet');
  const [shown, setShown] = useState('');
  const [publishing, setPublishing] = useState(false);

  const startYear = year?.startYear;
  const loadCheck = useCallback(() => startYear ? getScheduleCheck(startYear, semester) : Promise.resolve([]), [startYear, semester]);
  const check = useRemoteData(`check|${startYear}|${semester}|${version}`, loadCheck);
  const loadTimetable = useCallback(() => startYear ? loadSchedule(startYear, semester) : Promise.resolve(null), [startYear, semester]);
  const schedule = useRemoteData(`schedule|${startYear}|${semester}|${version}`, loadTimetable);

  // the latest run, so one started before leaving the page is still followed
  useEffect(() => {
    if (!startYear) return;
    let current = true;
    getLatestGeneration(startYear, semester)
      .then(latest => { if (current) setRun(latest); })
      .catch((reason: unknown) => { if (current) setRun(notFound(reason) ? null : undefined); });
    return () => { current = false; };
  }, [startYear, semester]);

  // asks again every few seconds while it runs; once it's done the draft loads
  const running = run?.status === 'RUNNING';
  useEffect(() => {
    if (!running || !run || !startYear) return;
    const timer = setTimeout(() => {
      getGeneration(startYear, semester, run.id)
        .then(next => {
          setError(undefined);
          setRun(next);
          if (next.status !== 'RUNNING') setVersion(value => value + 1);
        })
        .catch((reason: unknown) => {
          // runs live in the server's memory: after a restart the run is gone, so Generate comes back
          if (notFound(reason)) {
            setRun(null);
            setVersion(value => value + 1);
            return;
          }
          // a failed call shows and the page asks again
          setError(reason);
          setRun(current => current && { ...current });
        });
    }, POLL_MILLIS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearTimeout(timer); clearInterval(tick); };
  }, [running, run, startYear, semester]);

  async function generate(seconds?: number) {
    if (!startYear) return;
    setBusy(true);
    setError(undefined);
    try {
      setRun(await generateSchedule(startYear, semester, seconds));
      setNow(Date.now());
    } catch (reason) {
      setError(reason);
      setVersion(value => value + 1);
    } finally {
      setBusy(false);
    }
  }

  // the confirmation closes either way, a backend error shows in the banner
  async function publish() {
    if (!startYear) return;
    setError(undefined);
    try {
      await publishSchedule(startYear, semester);
      toast.success(t('schedule.published'));
      setVersion(value => value + 1);
    } catch (reason) {
      setError(reason);
    }
  }

  const changeSemester = (next: Semester) => {
    setChosen(next);
    setRun(undefined);
    setError(undefined);
    setShown('');
  };

  if (years.loading || years.error !== undefined) return <div className="role-page"><DataLoadState error={years.error} retry={years.retry} /></div>;

  const problems = check.data ?? [];
  const draft = schedule.data?.schedule;
  const replacing = schedule.data?.replacing ?? false;
  const elapsed = run ? Math.max(0, Math.round((now - new Date(run.startedAt).getTime()) / 1000)) : 0;
  const errorText = (reason: unknown) => isBackendError(reason) ? t(`errors.${reason.code}`, reason.params ?? {}) : t('common.unexpectedError');

  return (
    <div className="role-page">
      <header>
        <h1 className="sm-h2">{t('workspace.sections.schedule')}</h1>
        <p className="sm-caption">{t('schedule.intro')}</p>
      </header>
      {!year?.semesters ? (
        <EmptyState icon={CalendarCog} title={t('schedule.noSemesters')} body={t('schedule.noSemestersBody')}
          action={<Button variant="secondary" onClick={() => navigate('/academic-year')}>{t('workspace.sections.academicYear')}</Button>} />
      ) : (
        <>
          <Segmented<Semester> label={t('schedule.semester')} value={semester} onValueChange={changeSemester} options={[
            { value: 1, label: t('schedule.semesterN', { semester: 1, year: `${year.startYear}/${year.startYear + 1}` }) },
            { value: 2, label: t('schedule.semesterN', { semester: 2, year: `${year.startYear}/${year.startYear + 1}` }) },
          ]} />
          {error !== undefined && <Banner tone="danger">{errorText(error)}</Banner>}

          <Card className="schedule__check">
            <h2 className="sm-h4">{t('schedule.checklist')}</h2>
            {check.loading || check.error !== undefined ? (
              <DataLoadState error={check.error} retry={check.retry} />
            ) : problems.length === 0 ? (
              <p className="schedule__ready"><CircleCheck size={18} aria-hidden /> {t('schedule.ready')}</p>
            ) : (
              <ul className="schedule__problems">
                {problems.map(problem => <Problem key={JSON.stringify(problem)} problem={problem} />)}
              </ul>
            )}
            <div className="schedule__actions">
              {running ? (
                <p className="schedule__running" aria-live="polite">
                  <Spinner size={18} /> {t('schedule.running', { elapsed, seconds: run.seconds })}
                </p>
              ) : (
                <>
                  <Button icon={draft ? RefreshCw : Sparkles} loading={busy} disabled={problems.length > 0 || check.loading}
                    variant={draft?.status === 'DRAFT' ? 'secondary' : 'primary'} onClick={() => void generate()}>
                    {t(draft ? 'schedule.generateAgain' : 'schedule.generate')}
                  </Button>
                  {draft?.status === 'DRAFT' && (
                    <Button icon={Send} disabled={busy} onClick={() => setPublishing(true)}>{t('schedule.publish')}</Button>
                  )}
                </>
              )}
            </div>
            {run?.status === 'FAILED' && (
              <Banner tone="warning" action={run.error === 'NO_SCHEDULE_IN_TIME' && run.nextSeconds !== null && (
                <Button size="sm" variant="secondary" loading={busy} disabled={problems.length > 0} onClick={() => void generate(run.nextSeconds ?? undefined)}>
                  {t('schedule.tryLonger', { seconds: run.nextSeconds })}
                </Button>
              )}>
                {t(`errors.${run.error ?? 'SCHEDULE_GENERATION_FAILED'}`)}
              </Banner>
            )}
          </Card>

          {schedule.loading || schedule.error !== undefined ? (
            <DataLoadState error={schedule.error} retry={schedule.retry} />
          ) : !draft ? (
            <EmptyState icon={CalendarCog} title={t('schedule.none')} body={t('schedule.noneBody')} />
          ) : (
            <Draft schedule={draft} view={view} setView={setView} shown={shown} setShown={setShown} />
          )}

          <ConfirmDialog open={publishing} onClose={() => setPublishing(false)} icon={Send}
            title={t('schedule.publishTitle')} confirmLabel={t('schedule.publish')}
            description={t(replacing ? 'schedule.publishReplaceBody' : 'schedule.publishBody')} onConfirm={publish} />

          <MoveRequests key={`${year.startYear}|${semester}`} startYear={year.startYear} semester={semester}
            onMoved={() => setVersion(value => value + 1)} />
        </>
      )}
    </div>
  );
}

// one thing to fix, with a link where there's a page to fix it on
function Problem({ problem }: { problem: ScheduleProblemData }) {
  const { t } = useTranslation();
  const params = { ...problem.params };
  if (typeof params.roomType === 'string') params.roomType = t(`campusRooms.types.${params.roomType}`).toLowerCase();
  const text = problem.code === 'NOT_ENOUGH_FREE_SLOTS'
    ? t(params.teacher ? 'schedule.teacherNotFree' : 'schedule.classNotFree', params)
    : t(`errors.${problem.code}`, params);
  const fix = problem.code.startsWith('NO_ROOM') || problem.code === 'NOT_ENOUGH_ROOM_SLOTS' ? '/rooms' : undefined;
  return (
    <li>
      <TriangleAlert size={16} aria-hidden />
      <span>{text}</span>
      {fix && <Link to={fix}>{t('schedule.fix')}</Link>}
    </li>
  );
}

interface DraftProps {
  schedule: ScheduleData;
  view: View;
  setView: (view: View) => void;
  shown: string;
  setShown: (value: string) => void;
}

// the timetable by student set, teacher or room, with its penalty
function Draft({ schedule, view, setView, shown, setShown }: DraftProps) {
  const { t } = useTranslation();
  const options = new Map<string, string>();
  for (const entry of schedule.entries) {
    if (view === 'studentSet') {
      entry.studentSets.forEach((set, index) => options.set(setKey(entry, index), t('schedule.studentSet', { ...set })));
    } else if (view === 'teacher' && entry.teacherNumber !== null) {
      options.set(String(entry.teacherNumber), entry.teacher ?? '');
    } else if (view === 'room') {
      options.set(String(entry.roomId), entry.room);
    }
  }
  const sorted = [...options].sort((a, b) => a[1].localeCompare(b[1]));
  const picked = options.has(shown) ? shown : sorted[0]?.[0] ?? '';
  const entries = schedule.entries.filter(entry => view === 'studentSet' ? entry.studentSets.some((_, index) => setKey(entry, index) === picked)
    : view === 'teacher' ? String(entry.teacherNumber) === picked : String(entry.roomId) === picked);
  const items: TimetableItem[] = entries.map(entry => ({
    id: `${entry.subjectEditionId}-${entry.classSection}-${entry.session}`,
    title: entry.subject,
    details: view === 'studentSet' ? [`${entry.classSection} · ${entry.room}`, entry.teacher ?? t('schedule.noTeacher')]
      : view === 'teacher' ? [entry.classSection, entry.room] : [entry.classSection, entry.teacher ?? t('schedule.noTeacher')],
    start: `${dateOf(entry.day)}T${entry.start}:00`, end: `${dateOf(entry.day)}T${entry.end}:00`, color: subjectColor(entry.subjectEditionId),
  }));
  const label = sorted.find(([value]) => value === picked)?.[1] ?? '';

  return (
    <section className="schedule__draft" aria-label={t(schedule.status === 'DRAFT' ? 'schedule.draft' : 'schedule.publishedTitle')}>
      <div className="schedule__draft-head">
        <h2 className="sm-h4">{t(schedule.status === 'DRAFT' ? 'schedule.draft' : 'schedule.publishedTitle')}</h2>
        <StatusPill size="sm" tone={DOMAIN_STATUS[schedule.status].tone}>{DOMAIN_STATUS[schedule.status].label}</StatusPill>
        <span className="sm-caption">{t('schedule.penalty', { gaps: schedule.gaps, seconds: schedule.seconds })}</span>
      </div>
      <div className="schedule__pickers">
        <Segmented<View> label={t('timetables.show')} value={view} onValueChange={next => { setView(next); setShown(''); }} options={[
          { value: 'studentSet', label: t('schedule.studentSets') },
          { value: 'teacher', label: t('timetables.teacher') },
          { value: 'room', label: t('timetables.room') },
        ]} />
        {sorted.length > 0 && (
          <Select label={t(view === 'studentSet' ? 'schedule.studentSets' : `timetables.${view}`)} value={picked}
            onChange={event => setShown(event.target.value)} options={sorted.map(([value, name]) => ({ value, label: name }))} />
        )}
      </div>
      <WeekTimetable weekStart={TEMPLATE_MONDAY} items={items} label={t('schedule.weekOf', { name: label })} />
    </section>
  );
}
