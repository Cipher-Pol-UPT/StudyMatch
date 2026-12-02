import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { getMyGroups } from '../../../api/groups';
import { DataLoadState } from '../../../components/feedback/DataLoadState';
import { useRemoteData } from '../../../hooks/useRemoteData';
import { useStudentFormatting } from '../../../hooks/useStudentFormatting';
import { Avatar, Card, EmptyState, List, ListRow, StatusPill } from '../../../studymatch-ui';
import type { MyGroupData } from '../../../types/groups';
import './myGroups.css';

interface MyGroupsPageProps {
  me: number;
  profilePath: string;
}

// My groups (#15): the published groups you're in, one card each, latest assignment first as the backend sends them
export function MyGroupsPage({ me, profilePath }: MyGroupsPageProps) {
  const { t } = useTranslation();
  const groups = useRemoteData('my-groups', getMyGroups);

  if (groups.loading || groups.error !== undefined) {
    return <DataLoadState error={groups.error} retry={groups.retry} />;
  }
  return (
    <div className="role-page my-groups">
      <header>
        <h1 className="sm-h2">{t('myGroups.title')}</h1>
        <p className="sm-caption">{t('myGroups.intro')}</p>
      </header>
      {groups.data?.length ? (
        <div className="my-groups__grid">
          {groups.data.map(group => <GroupOfMine key={group.id} group={group} me={me} profilePath={profilePath} />)}
        </div>
      ) : (
        <EmptyState icon={Users} title={t('myGroups.none')} body={t('myGroups.noneBody')} />
      )}
    </div>
  );
}

// in a narrow card a long e-mail goes onto the next line after the @ or a dot, not in the middle of a word
const emailLines = (email: string) =>
  email.split(/(?<=[@.])/).flatMap((part, index) => (index ? [<wbr key={index} />, part] : [part]));

// each member opens their profile, yours opens My profile
function GroupOfMine({ group, me, profilePath }: { group: MyGroupData; me: number; profilePath: string }) {
  const { t } = useTranslation();
  const format = useStudentFormatting();
  return (
    <Card as="section" aria-label={t('myGroups.groupOf', { assignment: group.assignmentName, subject: group.subjectName })}
      title={group.assignmentName}
      description={t('myGroups.details', { code: group.subjectCode, subject: group.subjectName, number: group.number, date: format.date(group.assignmentDate) })}>
      <List plain>
        {group.members.map(member => (
          <ListRow key={member.number} linkAs={Link} chevron
            href={member.number === me ? profilePath : `/classmates/${member.number}`}
            leading={<Avatar name={member.name} src={`/api/students/${member.number}/pfp`} size={40} />}
            title={member.name}
            subtitle={emailLines(member.institutionalEmail)}
            trailing={member.blocked ? <StatusPill size="sm" tone="danger">{t('myGroups.blocked')}</StatusPill>
              : member.number === me ? <StatusPill size="sm">{t('help.you')}</StatusPill> : undefined} />
        ))}
      </List>
    </Card>
  );
}
