import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { getMySubjects } from '../../../api/enrolments';
import { isBackendError } from '../../../api/errors';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { useStudentFormatting } from '../../../hooks/useStudentFormatting';
import { Banner, Breadcrumbs, DomainStatus } from '../../../studymatch-ui';
import { SubjectClassmates } from './SubjectClassmates';
import { SubjectGrades } from './SubjectGrades';
import { yearLabel } from './yearLabel';
import './mySubjects.css';

// a subject from My subjects (#425): what you're enrolled in, from the same list, since there's no call for one
// edition, its grades (#426) and its students (#299)
export function StudentSubjectPage({ me, profilePath }: { me: number; profilePath: string }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  const { editionId } = useParams();
  const id = Number(editionId);
  const load = useCallback(async () => {
    const row = (await getMySubjects()).find(item => item.subjectEditionId === id);
    if (!row) throw { code: 'NOT_FOUND' };
    return row;
  }, [id]);
  const subject = useRemoteData(`my-subject:${editionId}`, load);
  const notFound = isBackendError(subject.error) && subject.error.code === 'NOT_FOUND';

  return (
    <div className="role-page my-subjects">
      <Breadcrumbs linkAs={Link} items={[{ label: t('mySubjects.title'), href: '/subjects' }, { label: subject.data?.subjectName ?? t('directory.subject') }]} />
      {notFound ? (
        <Banner tone="danger" action={<Link to="/subjects">{t('mySubjects.backToList')}</Link>}>{t('mySubjects.notFound')}</Banner>
      ) : subject.loading || subject.error !== undefined || !subject.data ? (
        <DataLoadState error={subject.error} retry={subject.retry} />
      ) : (
        <>
          <header className="my-subjects__head">
            <div>
              <h1 className="sm-h2">{subject.data.subjectName}</h1>
              <p className="directory-subject-meta">
                <span>{subject.data.subjectCode}</span>
                <span>{yearLabel(subject.data.academicYear)}</span>
                <span>{t('mySubjects.meta', { ects: subject.data.ects, classSection: subject.data.classSection })}</span>
              </p>
            </div>
            <div className="my-subjects__result">
              <DomainStatus status={subject.data.status} />
              <span>{subject.data.status === 'IN_PROGRESS' ? t('mySubjects.noFinalGrade') : format.grade(subject.data.finalGrade)}</span>
            </div>
          </header>
          <SubjectGrades editionId={id} />
          <SubjectClassmates editionId={id} me={me} profilePath={profilePath} />
        </>
      )}
    </div>
  );
}
