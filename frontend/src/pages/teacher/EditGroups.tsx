import { ArrowRightLeft, Check, Plus, Trash2, UserMinus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editGroups } from '../../api/groups';
import { GroupCard } from '../../components/groups/GroupCard';
import { Avatar, Banner, Button, Card, StatusPill, useFormFeedback } from '../../studymatch-ui';
import type { GroupingData } from '../../types/assignments';
import type { GroupData, GroupStatus, SavedGroupMemberData } from '../../types/groups';
import {
  addGroup, canSave, moveStudent, removeGroup, startEdit, takeOut, toRequest, warningsOf, type EditableGroup, type GroupWarning,
} from './groupEdit';
import { MoveStudentDialog } from './MoveStudentDialog';

export interface EditGroupsProps {
  editionId: number;
  assignmentId: number;
  status: GroupStatus;
  groups: GroupData[];
  rule: GroupingData;
  onSaved: (groups: GroupData[]) => void;
  onCancel: () => void;
}

// edit groups (#62): move students, add or remove groups. Sizes and constraints only warn, a student left without a
// group or an empty group stops saving. Nothing is sent until Save, Cancel just drops it all
export function EditGroups({ editionId, assignmentId, status, groups, rule, onSaved, onCancel }: EditGroupsProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback();
  const [edit, setEdit] = useState(() => startEdit(groups));
  const [moving, setMoving] = useState<{ student: SavedGroupMemberData; from: string | null }>();
  const targets = edit.groups.map((group, index) => ({ key: group.key, number: index + 1, size: group.members.length }));

  const save = () => feedback.submit(async () => {
    onSaved(await editGroups(editionId, assignmentId, status, toRequest(edit)));
  });

  const warningText = (warning: GroupWarning) => {
    switch (warning.code) {
      case 'TOO_SMALL': return t('editGroups.tooSmall', { limit: warning.limit });
      case 'TOO_BIG': return t('editGroups.tooBig', { limit: warning.limit });
      case 'MIXED_CLASSES': return t('editGroups.mixedClasses', { classes: warning.classes.join(', ') });
      case 'KEEP_APART': return t('editGroups.keepApart', { first: warning.first, second: warning.second });
      case 'NO_SHARED_LANGUAGE': return t('groups.noSharedLanguage');
    }
  };
  const warningOf = (group: EditableGroup) => {
    if (group.members.length === 0) return t('editGroups.empty');
    const warnings = warningsOf(group, rule).map(warningText);
    if (warnings.length < 2) return warnings[0];
    return <ul className="edit-groups__warnings">{warnings.map(text => <li key={text}>{text}</li>)}</ul>;
  };

  const moveButton = (student: SavedGroupMemberData, from: string | null) => (
    <Button size="sm" variant="ghost" icon={ArrowRightLeft} disabled={feedback.busy} aria-label={t('editGroups.moveOf', { name: student.name })}
      onClick={() => setMoving({ student, from })}>
      {t('editGroups.move')}
    </Button>
  );

  return (
    <div className="edit-groups">
      <div className="edit-groups__bar">
        <p className="sm-caption">{t(status === 'DRAFT' ? 'editGroups.intro' : 'editGroups.introPublished')}</p>
        <div className="groups__actions">
          <Button variant="secondary" icon={Plus} disabled={feedback.busy} onClick={() => setEdit(addGroup)}>{t('editGroups.addGroup')}</Button>
          <Button variant="ghost" disabled={feedback.busy} onClick={onCancel}>{t('common.cancel')}</Button>
          <Button icon={Check} loading={feedback.busy} disabled={!canSave(edit)} onClick={() => void save()}>{t('editGroups.save')}</Button>
        </div>
      </div>
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      {edit.withoutGroup.length > 0 && (
        <Card className="edit-groups__without" title={t('editGroups.withoutGroup', { count: edit.withoutGroup.length })}
          description={t('editGroups.withoutGroupHint')}>
          <ul className="group-card__members">
            {edit.withoutGroup.map(student => (
              <li key={student.number}>
                <Avatar name={student.name} size={28} />
                <span className="group-card__name">{student.name} <span className="sm-caption">· {student.classSection}</span></span>
                {moveButton(student, null)}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="groups__list">
        {edit.groups.map((group, index) => (
          <GroupCard key={group.key} number={index + 1} members={group.members} status={status} warning={warningOf(group)}
            actions={(
              <Button size="sm" variant="ghost" icon={Trash2} disabled={feedback.busy}
                aria-label={t('editGroups.removeOf', { number: index + 1 })} onClick={() => setEdit(current => removeGroup(current, group.key))}>
                {t('editGroups.remove')}
              </Button>
            )}
            memberAction={member => member.blocked ? (
              <span className="edit-groups__blocked">
                <StatusPill size="sm" tone="danger">{t('accountStatuses.BLOCKED')}</StatusPill>
                <Button size="sm" variant="ghost" icon={UserMinus} disabled={feedback.busy} aria-label={t('editGroups.takeOutOf', { name: member.name })}
                  onClick={() => setEdit(current => takeOut(current, member.number))}>
                  {t('editGroups.takeOut')}
                </Button>
              </span>
            ) : moveButton(member, group.key)} />
        ))}
      </div>
      {moving && (
        <MoveStudentDialog student={moving.student} from={moving.from} groups={targets} onClose={() => setMoving(undefined)}
          onMove={target => {
            setEdit(current => moveStudent(current, moving.student.number, target));
            setMoving(undefined);
          }} />
      )}
    </div>
  );
}
