import { FilePenLine } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { getMyGrades } from '../../../api/myGrades';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { useStudentFormatting } from '../../../hooks/useStudentFormatting';
import { Accordion, Button, DomainStatus, EmptyState, Segmented, Select } from '../../../studymatch-ui';
import { EnrolmentStatus } from '../../../types/enums';
import type { MyEditionGradesData } from '../../../types/myGrades';
import { yearLabel } from '../subjects/yearLabel';
import { GradesTable } from './GradesTable';
import './allGrades.css';

type StatusFilter = EnrolmentStatus | 'ALL';

// All my grades (#427): every subject's grades in one page, newest year first as the backend sends them, filtered by
// year and status. The filters stay in the address
export function AllGradesPage() {
  const { t } = useTranslation();
  const grades = useRemoteData('my-grades', getMyGrades);
  const [params, setParams] = useSearchParams();
  const year = Number(params.get('year')) || undefined;
  const status = (EnrolmentStatus as readonly string[]).includes(params.get('status') ?? '') ? params.get('status') as EnrolmentStatus : 'ALL';

  const filter = (key: 'year' | 'status', value: string) => setParams(current => {
    const next = new URLSearchParams(current);
    if (value === '' || value === 'ALL') next.delete(key);
    else next.set(key, value);
    return next;
  }, { replace: true });

  if (grades.loading || grades.error !== undefined || !grades.data) {
    return (
      <div className="role-page my-grades">
        <Header />
        <DataLoadState error={grades.error} retry={grades.retry} />
      </div>
    );
  }
  const years = [...new Set(grades.data.map(edition => edition.subject.academicYear))];
  const shown = grades.data.filter(edition =>
    (year === undefined || edition.subject.academicYear === year) && (status === 'ALL' || edition.subject.status === status));

  return (
    <div className="role-page my-grades">
      <Header />
      {grades.data.length === 0 ? (
        <EmptyState icon={FilePenLine} title={t('allGrades.none')} body={t('allGrades.noneBody')} />
      ) : (
        <>
          <div className="my-grades__filters">
            <Select label={t('directory.academicYear')} value={year === undefined ? '' : String(year)} onChange={event => filter('year', event.target.value)}
              options={[{ value: '', label: t('directory.allYears') }, ...years.map(value => ({ value: String(value), label: yearLabel(value) }))]} />
            <Segmented<StatusFilter> label={t('allGrades.status')} value={status} onValueChange={value => filter('status', value)}
              options={(['ALL', ...EnrolmentStatus] as StatusFilter[]).map(value => ({ value, label: value === 'ALL' ? t('allGrades.all') : t(`enrolmentStatuses.${value}`) }))} />
          </div>
          {shown.length === 0 ? (
            <EmptyState icon={FilePenLine} title={t('allGrades.noMatches')} body={t('allGrades.noMatchesBody')}
              action={<Button variant="secondary" onClick={() => setParams({}, { replace: true })}>{t('directory.clear')}</Button>} />
          ) : (
            // a new list when the filters change, so the subjects in progress open again
            <Accordion key={`${year}-${status}`} multiple variant="plain" className="my-grades__subjects"
              defaultOpen={shown.filter(edition => edition.subject.status === 'IN_PROGRESS').map(edition => String(edition.subject.subjectEditionId))}
              items={shown.map(edition => ({
                id: String(edition.subject.subjectEditionId),
                title: <SubjectTitle edition={edition} />,
                meta: <SubjectResult edition={edition} />,
                content: <GradesTable edition={edition} />,
              }))} />
          )}
        </>
      )}
    </div>
  );
}

function Header() {
  const { t } = useTranslation();
  return (
    <header>
      <h1 className="sm-h2">{t('allGrades.title')}</h1>
      <p className="sm-caption">{t('allGrades.intro')}</p>
    </header>
  );
}

function SubjectTitle({ edition }: { edition: MyEditionGradesData }) {
  return (
    <span className="my-grades__subject">
      <span className="sm-eyebrow">{edition.subject.subjectCode} · {yearLabel(edition.subject.academicYear)}</span>
      <span>{edition.subject.subjectName}</span>
    </span>
  );
}

function SubjectResult({ edition }: { edition: MyEditionGradesData }) {
  const format = useStudentFormatting();
  return (
    <span className="my-grades__result">
      <DomainStatus status={edition.subject.status} size="sm" />
      {edition.subject.finalGrade !== null && <strong>{format.grade(edition.subject.finalGrade)}</strong>}
    </span>
  );
}
