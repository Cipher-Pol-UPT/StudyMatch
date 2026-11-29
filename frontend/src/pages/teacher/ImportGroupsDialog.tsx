import { Check, Download } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getAssignment } from '../../api/assignments';
import { isBackendError } from '../../api/errors';
import { discardGroups, downloadGroupsTemplate, importGroups, publishGroups } from '../../api/groups';
import { GroupCard } from '../../components/groups/GroupCard';
import { Banner, Button, Dialog, FileDrop, Spinner, StatusPill, Table, useFormFeedback, type TableColumn } from '../../studymatch-ui';
import type { GroupingData } from '../../types/assignments';
import type { GroupData, GroupImportData, ImportProblemData } from '../../types/groups';
import { warningsOf, warningText } from './groupEdit';

interface ImportGroupsDialogProps {
  open: boolean;
  editionId: number;
  assignmentId: number;
  name: string;
  // what's there now, for the warning: importing replaces the draft, and the published groups once confirmed
  hasDraft: boolean;
  hasPublished: boolean;
  onPublished: (groups: GroupData[]) => void;
  // the import's drafts are gone, and with them any draft from before
  onDiscarded: () => void;
  onClose: () => void;
}

// import groups (#73): the file comes back as drafts with a preview. Nothing reaches the students until Confirm,
// which is generate's publish; Cancel and closing the dialog are its discard
export function ImportGroupsDialog({ open, editionId, assignmentId, name, hasDraft, hasPublished, onPublished, onDiscarded, onClose }: ImportGroupsDialogProps) {
  const { t } = useTranslation();
  const feedback = useFormFeedback();
  const [preview, setPreview] = useState<{ data: GroupImportData; rule: GroupingData }>();
  const [invalid, setInvalid] = useState<ImportProblemData[]>();

  function reset() {
    setPreview(undefined);
    setInvalid(undefined);
  }

  async function saveTemplate() {
    const template = await downloadGroupsTemplate();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(template);
    link.download = 'groups.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  // the warning above the file already asked, so published groups are replaced without a second question. The import
  // saves the drafts, so it goes last: anything failing before it leaves the backend as the page shows it
  function readFile([file]: File[]) {
    if (!file) return;
    setInvalid(undefined);
    void feedback.submit(async () => {
      try {
        const assignment = await getAssignment(editionId, assignmentId);
        if (!assignment.grouping) throw { code: 'ASSIGNMENT_NOT_GROUP_WORK' };
        const data = await importGroups(editionId, assignmentId, file, hasPublished);
        setPreview({ data, rule: assignment.grouping });
      } catch (caught) {
        if (isBackendError(caught) && caught.code === 'GROUP_IMPORT_INVALID_ROWS') setInvalid(caught.params?.rows as ImportProblemData[]);
        throw caught;
      }
    });
  }

  const confirm = () => feedback.submit(async () => {
    if (!preview) return;
    await publishGroups(editionId, assignmentId);
    onPublished(preview.data.groups.map(({ group }) => ({ ...group, status: 'PUBLISHED' })));
    reset();
  });

  const cancel = () => feedback.submit(async () => {
    if (preview) {
      await discardGroups(editionId, assignmentId);
      onDiscarded();
    } else {
      onClose();
    }
    reset();
  });

  const problemColumns: TableColumn<ImportProblemData>[] = [
    { key: 'row', header: t('groupImport.line'), render: row => <span className="sm-num">{row.row}</span> },
    { key: 'number', header: t('groupImport.studentNumber'), render: row => row.number ?? '—' },
    { key: 'reason', header: t('groupImport.reason'), render: row => t(`groupImport.reasons.${row.reason}`) },
  ];

  const warningOf = (group: GroupData, rule: GroupingData) => {
    const warnings = warningsOf({ key: '', id: group.id, members: group.members, sharedLanguages: group.sharedLanguages }, rule)
      .map(warning => warningText(t, warning));
    if (warnings.length < 2) return warnings[0];
    return <ul className="edit-groups__warnings">{warnings.map(text => <li key={text}>{text}</li>)}</ul>;
  };

  const footer = preview ? (
    <>
      <Button variant="secondary" disabled={feedback.busy} onClick={() => void cancel()}>{t('groupImport.cancel')}</Button>
      <Button icon={Check} loading={feedback.busy} onClick={() => void confirm()}>{t('groups.publish')}</Button>
    </>
  ) : undefined;

  return (
    <Dialog open={open} onClose={() => { if (!feedback.busy) void cancel(); }} size={preview ? 'xl' : 'lg'}
      title={preview ? t('groupImport.previewTitle') : t('groupImport.title')} description={name} footer={footer}>
      {preview ? (
        <div className="group-import">
          <p className="sm-caption">
            {t('groupImport.summary', { imported: preview.data.imported, skipped: preview.data.skipped.length, leftover: preview.data.leftover })}
          </p>
          {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
          {preview.data.skipped.length > 0 && (
            <section className="group-import__section">
              <h3 className="group-import__heading">{t('groupImport.skipped', { count: preview.data.skipped.length })}</h3>
              <Table label={t('groupImport.skippedLabel')} columns={problemColumns} rows={preview.data.skipped} rowKey={row => row.row} />
            </section>
          )}
          <div className="groups__list">
            {preview.data.groups.map(({ origin, group }) => (
              <GroupCard key={group.number} number={group.number} members={group.members}
                warning={warningOf(group, preview.rule)}
                explanation={t(origin === 'IMPORTED' ? 'groupImport.imported' : 'groupImport.leftover')}
                memberAction={member => preview.data.placed.includes(member.number) && <StatusPill size="sm" tone="info">{t('groupImport.placed')}</StatusPill>} />
            ))}
          </div>
        </div>
      ) : (
        <div className="group-import">
          <p className="group-import__format">{t('groupImport.format')}</p>
          <Button variant="secondary" icon={Download} disabled={feedback.busy} onClick={() => void feedback.submit(saveTemplate)}>
            {t('groupImport.template')}
          </Button>
          {(hasDraft || hasPublished) && (
            <Banner tone="warning">{t(hasPublished ? 'groupImport.replacePublished' : 'groupImport.replaceDraft')}</Banner>
          )}
          {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
          {invalid && invalid.length > 0 && (
            <Table label={t('groupImport.invalidLabel')} columns={problemColumns} rows={invalid} rowKey={row => `${row.row}-${row.reason}`} />
          )}
          {feedback.busy
            ? <div className="group-import__loading"><Spinner /></div>
            : <FileDrop accept=".csv,text/csv" onFiles={readFile} hint={t('groupImport.hint')} preview={false} />}
        </div>
      )}
    </Dialog>
  );
}
