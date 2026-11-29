import { ArrowRightLeft } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, RadioGroup } from '../../studymatch-ui';
import type { GroupMemberData } from '../../types/groups';

const NO_GROUP = 'none';

export interface MoveStudentDialogProps {
  student: GroupMemberData;
  // the group they're in, null when they have none
  from: string | null;
  groups: { key: string; number: number; size: number }[];
  onMove: (target: string | null) => void;
  onClose: () => void;
}

// picking the group from a list, so it works with the keyboard and without dragging
export function MoveStudentDialog({ student, from, groups, onMove, onClose }: MoveStudentDialogProps) {
  const { t } = useTranslation();
  const options = [
    ...groups.filter(group => group.key !== from).map(group => ({
      value: group.key, label: t('groups.groupNumber', { number: group.number }), description: t('groups.size', { count: group.size }),
    })),
    ...(from === null ? [] : [{ value: NO_GROUP, label: t('editGroups.noGroup'), description: t('editGroups.noGroupHint') }]),
  ];
  const [target, setTarget] = useState(options[0]?.value);

  return (
    <Dialog open onClose={onClose} size="sm" icon={ArrowRightLeft} title={t('editGroups.moveTitle', { name: student.name })}
      footer={(
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button icon={ArrowRightLeft} disabled={!target} onClick={() => target && onMove(target === NO_GROUP ? null : target)}>
            {t('editGroups.move')}
          </Button>
        </>
      )}>
      <RadioGroup label={t('editGroups.moveTo')} name="target" value={target} onValueChange={setTarget} options={options} variant="cards" />
    </Dialog>
  );
}
