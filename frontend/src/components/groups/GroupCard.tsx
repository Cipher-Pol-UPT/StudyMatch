import { Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Avatar, Banner, Card, StatusPill } from '../../studymatch-ui';
import type { GroupMemberData, GroupStatus } from '../../types/groups';
import './groupCard.css';

interface GroupCardProps<M extends GroupMemberData> {
  number: number;
  members: M[];
  status?: GroupStatus;
  // why it was formed, under the members
  explanation?: ReactNode;
  // something the teacher should look at, above the members
  warning?: ReactNode;
  // editing (#62): buttons next to the status, and one per member
  actions?: ReactNode;
  memberAction?: (member: M) => ReactNode;
}

// one group: shared by generate, view, edit and import groups
export function GroupCard<M extends GroupMemberData>({ number, members, status, explanation, warning, actions, memberAction }: GroupCardProps<M>) {
  const { t } = useTranslation();
  const pill = status && <StatusPill size="sm" tone={status === 'DRAFT' ? 'warning' : 'success'}>{t(`groupStatuses.${status}`)}</StatusPill>;
  return (
    <Card title={t('groups.groupNumber', { number })} description={t('groups.size', { count: members.length })}
      action={actions ? <div className="group-card__actions">{pill}{actions}</div> : pill}>
      <div className="group-card">
        {warning && <Banner tone="warning">{warning}</Banner>}
        <ul className="group-card__members">
          {members.map(member => (
            <li key={member.number} className="group-card__member">
              <span className="group-card__identity">
                <Avatar name={member.name} size={28} />
                <span className="group-card__name" title={`${member.name} · ${member.classSection}`}>
                  {member.name} <span className="sm-caption">· {member.classSection}</span>
                </span>
              </span>
              {memberAction?.(member)}
            </li>
          ))}
        </ul>
        {explanation && <p className="sm-caption group-card__why"><Sparkles size={14} aria-hidden="true" />{explanation}</p>}
      </div>
    </Card>
  );
}
