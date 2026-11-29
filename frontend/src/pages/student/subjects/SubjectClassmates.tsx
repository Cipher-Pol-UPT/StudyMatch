import { Users } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getClassmates } from '../../../api/enrolments';
import { isBackendError } from '../../../api/errors';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { Avatar, Banner, Card, EmptyState, List, ListRow, Skeleton, StatusPill } from '../../../studymatch-ui';

interface SubjectClassmatesProps {
  editionId: number;
  me: number;
  profilePath: string;
}

// a subject's students (#299): only their picture, name and class. Each opens their profile, whose Back comes back
// here; your own row opens My profile
export function SubjectClassmates({ editionId, me, profilePath }: SubjectClassmatesProps) {
  const { t } = useTranslation();
  const load = useCallback(() => getClassmates(editionId), [editionId]);
  const classmates = useRemoteData(`classmates:${editionId}`, load);
  const others = classmates.data?.filter(row => row.number !== me) ?? [];

  if (isBackendError(classmates.error) && classmates.error.code === 'NOT_FOUND') {
    return <Banner tone="danger" action={<Link to="/subjects">{t('mySubjects.backToList')}</Link>}>{t('mySubjects.notFound')}</Banner>;
  }
  return (
    <Card title={t('mySubjects.classmates')} description={classmates.data && others.length > 0 ? t('mySubjects.classmatesCount', { count: others.length }) : undefined}>
      {classmates.loading ? (
        <div className="my-subjects__skeleton" aria-busy="true" aria-label={t('mySubjects.classmates')}>
          {[0, 1, 2].map(index => <Skeleton key={index} h={48} r="var(--sm-r-md)" />)}
        </div>
      ) : classmates.error !== undefined ? (
        <DataLoadState error={classmates.error} retry={classmates.retry} />
      ) : others.length === 0 ? (
        <EmptyState icon={Users} title={t('mySubjects.alone')} body={t('mySubjects.aloneBody')} />
      ) : (
        <List plain className="my-subjects__classmates">
          {classmates.data?.map(row => (
            <ListRow key={row.number} linkAs={Link} chevron
              href={row.number === me ? profilePath : `/classmates/${row.number}`}
              leading={<Avatar name={row.name} src={`/api/students/${row.number}/pfp`} size={40} />}
              title={row.name}
              subtitle={t('mySubjects.classOf', { classSection: row.classSection })}
              trailing={row.number === me ? <StatusPill size="sm">{t('help.you')}</StatusPill> : undefined} />
          ))}
        </List>
      )}
    </Card>
  );
}
