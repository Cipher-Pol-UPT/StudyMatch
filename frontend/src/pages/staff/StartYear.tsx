import { CalendarPlus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getNextAcademicYear, startAcademicYear } from '../../api/academicYears';
import { isBackendError } from '../../api/errors';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Card, Dialog, Table, useToast, type TableColumn } from '../../studymatch-ui';
import type { NextAcademicYearData, SemesterDatesData, UnfinishedEnrolmentData } from '../../types/academicYears';
import { yearLabel } from '../student/subjects/yearLabel';
import { SemesterDatesForm } from './SemesterDatesForm';
import { suggestedSemesters } from './semesterDates';
import './startYear.css';

const localDate = (day: string) => new Date(`${day}T00:00:00`);

// Staff → Academic year → starting the next one (#67). The year comes from the backend, never typed: the one after
// the current, or this one from September for the first
export function StartYear({ onStarted }: { onStarted: () => void }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const preview = useRemoteData('next-academic-year', getNextAcademicYear);
  // what Staff opened, so reloading behind the dialog doesn't change the year being confirmed
  const [confirming, setConfirming] = useState<NextAcademicYearData>();
  const dayFormat = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const formatDay = (day: string) => dayFormat.format(localDate(day));
  const next = preview.data;

  const reload = () => {
    preview.retry();
    onStarted();
  };

  async function start(semesters: SemesterDatesData) {
    if (!confirming) return;
    const year = yearLabel(confirming.nextStartYear);
    try {
      await startAcademicYear({ startYear: confirming.nextStartYear, semesters });
    } catch (error) {
      // someone started it first: the page shows the year that's current now and the banner says why
      if (isBackendError(error) && error.code === 'ACADEMIC_YEAR_NOT_NEXT') reload();
      throw error;
    }
    setConfirming(undefined);
    reload();
    toast.success(t('startYear.started', { year }));
  }

  return (
    <Card className="start-year">
      <div className="days-off__head">
        <div>
          <h2 className="sm-h4">{t('startYear.title')}</h2>
          {next && (
            <p className="sm-caption">
              {next.currentStartYear === null
                ? t('startYear.first', { year: yearLabel(next.nextStartYear) })
                : t('startYear.body', { year: yearLabel(next.nextStartYear), current: yearLabel(next.currentStartYear) })}
            </p>
          )}
        </div>
        {next && (
          <Button variant="danger" icon={CalendarPlus} onClick={() => setConfirming(next)}>
            {t('startYear.start', { year: yearLabel(next.nextStartYear) })}
          </Button>
        )}
      </div>
      {(preview.loading || preview.error !== undefined) && <DataLoadState error={preview.error} retry={preview.retry} />}
      <Dialog open={confirming !== undefined} onClose={() => setConfirming(undefined)} size="lg" icon={TriangleAlert} iconTone="danger"
        title={confirming ? t('startYear.start', { year: yearLabel(confirming.nextStartYear) }) : ''}
        description={confirming && t('startYear.hint', {
          from: formatDay(`${confirming.nextStartYear}-09-01`), to: formatDay(`${confirming.nextStartYear + 1}-08-31`),
        })}>
        {confirming && (
          <div className="start-year__confirm">
            <Banner tone="danger" title={t('startYear.cantUndo')}>
              {t('startYear.whatHappens', { year: yearLabel(confirming.nextStartYear) })}
            </Banner>
            <Unfinished preview={confirming} />
            <SemesterDatesForm startYear={confirming.nextStartYear} initial={suggestedSemesters(confirming.nextStartYear)} danger
              submitLabel={t('startYear.start', { year: yearLabel(confirming.nextStartYear) })} formatDay={formatDay}
              onSubmit={start} onCancel={() => setConfirming(undefined)} />
          </div>
        )}
      </Dialog>
    </Card>
  );
}

// the current year's enrolments still without a final grade; only a warning, starting still works
function Unfinished({ preview }: { preview: NextAcademicYearData }) {
  const { t } = useTranslation();
  if (preview.currentStartYear === null) return null;
  const current = yearLabel(preview.currentStartYear);
  const rows = preview.unfinishedEnrolments;
  if (rows.length === 0) return <Banner tone="success">{t('startYear.allFinished', { current })}</Banner>;

  const columns: TableColumn<UnfinishedEnrolmentData>[] = [
    {
      key: 'student', header: t('startYear.student'),
      render: row => <><span>{row.studentName}</span> <span className="sm-caption">{row.studentNumber}</span></>,
    },
    { key: 'subject', header: t('startYear.subject'), render: row => `${row.subjectCode} · ${row.subjectName}` },
    { key: 'classSection', header: t('startYear.classSection') },
  ];
  return (
    <section className="start-year__unfinished">
      <h3>{t('startYear.unfinished', { count: rows.length })}</h3>
      <p className="sm-caption">{t('startYear.unfinishedHint', { current })}</p>
      <Table label={t('startYear.unfinished', { count: rows.length })} columns={columns} rows={rows} dense maxHeight={240}
        rowKey={row => `${row.studentNumber}-${row.subjectCode}`} />
    </section>
  );
}
