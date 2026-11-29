import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { isBackendError } from '../../../api/errors';
import { getMySubjectGrades } from '../../../api/myGrades';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { Banner, Skeleton } from '../../../studymatch-ui';
import { GradesTable } from '../grades/GradesTable';

// a subject's grades (#426): the same table All my grades (#427) shows for each subject
export function SubjectGrades({ editionId }: { editionId: number }) {
  const { t } = useTranslation();
  const load = useCallback(() => getMySubjectGrades(editionId), [editionId]);
  const grades = useRemoteData(`my-subject-grades:${editionId}`, load);

  if (isBackendError(grades.error) && grades.error.code === 'NOT_FOUND') {
    return <Banner tone="danger" action={<Link to="/subjects">{t('mySubjects.backToList')}</Link>}>{t('mySubjects.notFound')}</Banner>;
  }
  return (
    <section className="my-subjects__grades" aria-labelledby="my-subject-grades">
      <h2 id="my-subject-grades" className="sm-title">{t('mySubjects.grades')}</h2>
      {grades.loading ? (
        <Skeleton h={160} r="var(--sm-r-lg)" />
      ) : grades.error !== undefined || !grades.data ? (
        <DataLoadState error={grades.error} retry={grades.retry} />
      ) : (
        <GradesTable edition={grades.data} />
      )}
    </section>
  );
}
