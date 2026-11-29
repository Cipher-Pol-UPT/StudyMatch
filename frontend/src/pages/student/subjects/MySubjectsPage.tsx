import { FolderOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getMySubjects } from '../../../api/enrolments';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { useStudentFormatting } from '../../../hooks/useStudentFormatting';
import { DomainStatus, EmptyState } from '../../../studymatch-ui';
import type { EnrolmentRecordData } from '../../../types/studentDirectory';
import { yearLabel } from './yearLabel';
import './mySubjects.css';

// My subjects (#425): every edition you're or were enrolled in, by academic year, newest first as the backend sends them
export function MySubjectsPage() {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const subjects = useRemoteData('my-subjects', getMySubjects);

  if (subjects.loading || subjects.error !== undefined) {
    return <DataLoadState error={subjects.error} retry={subjects.retry} />;
  }
  const years = [...new Set(subjects.data?.map(row => row.academicYear))];
  const ofYear = (year: number) => subjects.data?.filter(row => row.academicYear === year) ?? [];

  return (
    <div className="role-page my-subjects">
      <header>
        <h1 className="sm-h2">{t('mySubjects.title')}</h1>
        <p className="sm-caption">{t('mySubjects.intro')}</p>
      </header>
      {years.length === 0 ? (
        <EmptyState icon={FolderOpen} title={t('mySubjects.none')} body={t('mySubjects.noneBody')} />
      ) : years.map(year => (
        <section key={year} className="my-subjects__year" aria-labelledby={`year-${year}`}>
          <h2 id={`year-${year}`} className="sm-eyebrow">{yearLabel(year)}</h2>
          <div className="role-grid">
            {ofYear(year).map(row => <SubjectCard key={row.subjectEditionId} row={row} grade={format.grade} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function SubjectCard({ row, grade }: { row: EnrolmentRecordData; grade: (value: number | null) => string }) {
  const { t } = useTranslation();
  return (
    <Link className="role-card my-subjects__card" to={`/subjects/${row.subjectEditionId}`}>
      <span className="sm-eyebrow">{row.subjectCode}</span>
      <h3>{row.subjectName}</h3>
      <p>{t('mySubjects.meta', { ects: row.ects, classSection: row.classSection })}</p>
      <div className="my-subjects__result">
        <DomainStatus status={row.status} size="sm" />
        <span>{row.status === 'IN_PROGRESS' ? t('mySubjects.noFinalGrade') : grade(row.finalGrade)}</span>
      </div>
    </Link>
  );
}
