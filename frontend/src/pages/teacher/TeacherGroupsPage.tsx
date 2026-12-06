import { Check, Download, Pencil, RefreshCw, Sparkles, Trash2, Upload, Users } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOutletContext, useParams } from 'react-router-dom';
import { getAssignment } from '../../api/assignments';
import { isBackendError } from '../../api/errors';
import { getGradeSheet } from '../../api/grades';
import { discardGroups, generateGroups, getGroupGeneration, getGroups, publishGroups } from '../../api/groups';
import { GeneratingGroups } from '../../components/groups/GeneratingGroups';
import { GroupCard } from '../../components/groups/GroupCard';
import { groupSummary } from '../../components/groups/groupSummary';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Dialog, EmptyState, StatusPill, useToast } from '../../studymatch-ui';
import type { GroupingData } from '../../types/assignments';
import type { GroupData, GroupGenerationData, GroupMemberData, GroupPreviewData, GroupStatus } from '../../types/groups';
import type { SubjectEditionData } from '../../types/studentDirectory';
import { EditGroups } from './EditGroups';
import { ExportGroupsDialog } from './ExportGroupsDialog';
import { warningsOf, warningText } from './groupEdit';
import { ImportGroupsDialog } from './ImportGroupsDialog';
import './assignments.css';

type Busy = 'generating' | 'publishing' | 'discarding' | 'opening' | 'checking';
// what the backend keeps: until a regeneration is confirmed there can be both
interface SavedGroups { draft: GroupPreviewData[]; published: GroupPreviewData[] }

// view an assignment's groups (#58), generate them (#56) and edit them (#62). The draft shows while there is one,
// the published groups otherwise
export function TeacherGroupsPage() {
  const edition = useOutletContext<SubjectEditionData>();
  const { assignmentId } = useParams();
  const id = Number(assignmentId);
  const { t } = useTranslation();
  const toast = useToast();
  // the assignment's name and whether it's group work come from the grade sheet, like the Assignments tab, and its
  // saved groups come with it
  const load = useCallback(async () => {
    const [sheet, groups] = await Promise.all([getGradeSheet(edition.id), getGroups(edition.id, id)]);
    const assignment = sheet.assignments.find(item => item.id === id);
    if (!assignment?.groupWork) throw { code: 'NOT_FOUND' };
    return { assignment, groups };
  }, [edition.id, id]);
  const loaded = useRemoteData(`groups:${edition.id}:${id}`, load);
  // what changed on this page since loading; until then, the loaded groups
  const [changed, setChanged] = useState<SavedGroups>();
  const saved = changed ?? loaded.data?.groups;
  const status: GroupStatus = saved?.draft.length ? 'DRAFT' : 'PUBLISHED';
  const shown = saved?.draft.length ? saved.draft : saved?.published;
  const groups = shown?.length ? shown : undefined;
  const [busy, setBusy] = useState<Busy>();
  const [error, setError] = useState<string>();
  const [replacing, setReplacing] = useState(false);
  // while generating: what the server plans, and the groups once back, kept until the loader has finished
  const [plan, setPlan] = useState<{ data: GroupGenerationData | null; expectedMs?: number }>();
  const [generated, setGenerated] = useState<GroupPreviewData[]>();
  // editing (#62): the saved groups with their ids and the rule the warnings follow
  const [editing, setEditing] = useState<{ groups: GroupData[]; rule: GroupingData }>();
  const [transfer, setTransfer] = useState<'import' | 'export'>();
  // publishing tells every student and makes the chats (#526), so it asks first: the groups that break a rule, by number
  const [confirming, setConfirming] = useState<{ number: number; warnings: string[] }[]>();
  const run = useRef(0);

  const message = (caught: unknown) => isBackendError(caught) ? t(`errors.${caught.code}`, caught.params ?? {}) : t('common.unexpectedError');

  async function generate(replacePublished = false) {
    const current = ++run.current;
    setReplacing(false);
    setBusy('generating');
    setError(undefined);
    setPlan(undefined);
    setGenerated(undefined);
    const started = Date.now();
    const request = generateGroups(edition.id, id, replacePublished);
    // asked at the same time, it's cheap (class sizes only): its round trip stands for the server's own time, searchMillis is the most the algorithm searches
    getGroupGeneration(edition.id, id).then(
      data => { if (run.current === current) setPlan({ data, expectedMs: Date.now() - started + data.searchMillis }); },
      () => { if (run.current === current) setPlan({ data: null }); },
    );
    try {
      setGenerated(await request);
    } catch (caught) {
      // published groups: warn first, students have seen them
      if (isBackendError(caught) && caught.code === 'GROUPS_ALREADY_PUBLISHED') setReplacing(true);
      else setError(message(caught));
      setBusy(undefined);
    }
  }

  // the loader filled its bar: now the new draft takes its place, the published groups stay until it's confirmed
  const showGenerated = useCallback(() => {
    setChanged(current => ({ draft: generated ?? [], published: (current ?? loaded.data?.groups)?.published ?? [] }));
    setBusy(undefined);
  }, [generated, loaded.data]);

  // the shown groups come without ids, so editing loads the saved ones of the same status, with the assignment's rule
  async function openEdit() {
    setBusy('opening');
    setError(undefined);
    try {
      const [saved, assignmentData] = await Promise.all([getGroups(edition.id, id), getAssignment(edition.id, id)]);
      if (!assignmentData.grouping) throw { code: 'ASSIGNMENT_NOT_GROUP_WORK' };
      setEditing({ groups: status === 'DRAFT' ? saved.draft : saved.published, rule: assignmentData.grouping });
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(undefined);
    }
  }

  function edited(groups: GroupData[]) {
    setChanged({ draft: status === 'DRAFT' ? groups : [], published: status === 'DRAFT' ? saved?.published ?? [] : groups });
    setEditing(undefined);
    toast.success(t(status === 'DRAFT' ? 'editGroups.saved' : 'editGroups.savedPublished'));
  }

  // import groups (#73): confirming published the file's groups, cancelling dropped every draft
  function imported(groups: GroupData[]) {
    setChanged({ draft: [], published: groups });
    setTransfer(undefined);
    toast.success(t('groups.published'));
  }

  function importCancelled() {
    setChanged({ draft: [], published: saved?.published ?? [] });
    setTransfer(undefined);
    toast.success(t('groupImport.cancelled'));
  }

  // the rule comes with the assignment, like editing; a fresh preview doesn't say who's blocked, generate leaves them out
  async function confirmPublish() {
    setBusy('checking');
    setError(undefined);
    try {
      const assignmentData = await getAssignment(edition.id, id);
      if (!assignmentData.grouping) throw { code: 'ASSIGNMENT_NOT_GROUP_WORK' };
      const rule = assignmentData.grouping;
      setConfirming((saved?.draft ?? []).map(group => ({
        number: group.number,
        warnings: warningsOf({
          key: '', id: null, sharedLanguages: group.sharedLanguages,
          members: group.members.map(member => ({ attendanceApplicable: true, blocked: false, ...member })),
        }, rule).map(warning => warningText(t, warning)),
      })).filter(group => group.warnings.length > 0));
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(undefined);
    }
  }

  async function act(action: Exclude<Busy, 'generating' | 'opening' | 'checking'>) {
    setBusy(action);
    setError(undefined);
    try {
      if (action === 'publishing') {
        await publishGroups(edition.id, id);
        setConfirming(undefined);
        setChanged({ draft: [], published: saved?.draft ?? [] });
        toast.success(t('groups.published'));
      } else {
        // the published groups, if any, show again
        await discardGroups(edition.id, id);
        setChanged({ draft: [], published: saved?.published ?? [] });
        toast.success(t('groups.discarded'));
      }
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(undefined);
    }
  }

  if (loaded.loading || loaded.error !== undefined || !loaded.data) {
    return <DataLoadState error={loaded.error} retry={loaded.retry} />;
  }

  const name = loaded.data.assignment.name;
  const draft = groups && status === 'DRAFT';
  const students = groups?.reduce((sum, group) => sum + group.members.length, 0) ?? 0;
  // saved members say if attendance applies (never the statute's type, GR7) and if they're blocked (GR5); a
  // fresh preview doesn't
  const marker = (member: GroupMemberData) => (
    <>
      {'attendanceApplicable' in member && !member.attendanceApplicable && <StatusPill size="sm">{t('groups.attendanceNotApplicable')}</StatusPill>}
      {'blocked' in member && member.blocked && <StatusPill size="sm" tone="danger">{t('accountStatuses.BLOCKED')}</StatusPill>}
    </>
  );

  return (
    <>
      <div className="assignments__head">
        <div>
          <h2 className="sm-title">{t('groups.title', { name })}</h2>
          <p className="sm-caption">
            {!groups ? t('groups.intro') : draft ? t('groups.draftIntro') : t('groups.count', { count: groups.length, students })}
          </p>
        </div>
        {!editing && (
          <div className="groups__actions">
            {/* the files are occasional, so they're quieter than working on the groups, and Publish is the one main action */}
            <Button variant="ghost" icon={Upload} disabled={busy !== undefined} onClick={() => setTransfer('import')}>{t('groupImport.import')}</Button>
            {/* only the published groups go out, a draft can still change */}
            <Button variant="ghost" icon={Download} disabled={busy !== undefined || !saved?.published.length}
              onClick={() => setTransfer('export')}>{t('groupExport.export')}</Button>
            {groups && (
              <>
                <Button variant="secondary" icon={RefreshCw} disabled={busy !== undefined} onClick={() => generate()}>{t('groups.regenerate')}</Button>
                <Button variant="secondary" icon={Pencil} disabled={busy !== undefined} loading={busy === 'opening'}
                  onClick={() => void openEdit()}>{t('editGroups.edit')}</Button>
              </>
            )}
            {draft && (
              <>
                <Button variant="danger" icon={Trash2} disabled={busy !== undefined} loading={busy === 'discarding'}
                  onClick={() => act('discarding')}>{t('groups.discard')}</Button>
                <Button icon={Check} disabled={busy !== undefined} loading={busy === 'checking'}
                  onClick={() => void confirmPublish()}>{t('groups.publish')}</Button>
              </>
            )}
          </div>
        )}
      </div>
      {error && <Banner tone="danger">{error}</Banner>}
      {draft && !editing && busy !== 'generating' && saved?.published.length ? <Banner tone="info">{t('groups.publishedStay')}</Banner> : null}
      {editing ? (
        <EditGroups editionId={edition.id} assignmentId={id} status={status} groups={editing.groups} rule={editing.rule}
          onSaved={edited} onCancel={() => setEditing(undefined)} />
      ) : busy === 'generating' ? (
        <GeneratingGroups plan={plan?.data} expectedMs={plan?.expectedMs} done={generated !== undefined} onFinished={showGenerated} />
      ) : !groups ? (
        <EmptyState icon={Users} title={t('groups.generate')} body={t('groups.generateBody')}
          action={<Button icon={Sparkles} disabled={busy !== undefined} onClick={() => generate()}>{t('groups.generate')}</Button>} />
      ) : (
        <div className="groups__list">
          {groups.map(group => (
            <GroupCard key={group.number} number={group.number} members={group.members} status={status} memberAction={marker}
              warning={group.sharedLanguages.length === 0 ? t('groups.noSharedLanguage') : undefined}
              warningAction={group.sharedLanguages.length === 0 ? (
                <Button size="sm" variant="secondary" icon={Pencil} disabled={busy !== undefined} loading={busy === 'opening'}
                  onClick={() => void openEdit()}>{t('editGroups.edit')}</Button>
              ) : undefined}
              summary={groupSummary(group.summary, t)}
              explanation={group.sharedLanguages.length > 0
                ? t('groups.sharedLanguages', { languages: group.sharedLanguages.map(code => t(`languages.${code}`)).join(', ') })
                : undefined} />
          ))}
        </div>
      )}
      <Dialog open={replacing} onClose={() => setReplacing(false)} title={t('groups.replaceTitle')}
        description={t('groups.replaceDescription', { name })}
        footer={(
          <>
            <Button variant="secondary" onClick={() => setReplacing(false)}>{t('groups.keep')}</Button>
            <Button variant="danger" icon={RefreshCw} onClick={() => generate(true)}>{t('groups.replace')}</Button>
          </>
        )}>
        <Banner tone="warning">{t('groups.replaceWarning')}</Banner>
      </Dialog>
      <Dialog open={confirming !== undefined} onClose={() => { if (busy !== 'publishing') setConfirming(undefined); }}
        title={t('groups.publishTitle')}
        description={t('groups.publishDescription', { count: groups?.length ?? 0, students })}
        footer={(
          <>
            <Button variant="secondary" disabled={busy === 'publishing'} onClick={() => setConfirming(undefined)}>{t('common.cancel')}</Button>
            <Button icon={Check} loading={busy === 'publishing'} onClick={() => act('publishing')}>{t('groups.publish')}</Button>
          </>
        )}>
        {error && <Banner tone="danger">{error}</Banner>}
        {confirming?.length ? (
          <Banner tone="warning" title={t('groups.publishWarnings', { count: confirming.length })}>
            <ul className="edit-groups__warnings">
              {confirming.map(group => (
                <li key={group.number}>{t('groups.groupNumber', { number: group.number })}: {group.warnings.join(' ')}</li>
              ))}
            </ul>
          </Banner>
        ) : null}
      </Dialog>
      <ImportGroupsDialog open={transfer === 'import'} editionId={edition.id} assignmentId={id} name={name}
        hasDraft={Boolean(saved?.draft.length)} hasPublished={Boolean(saved?.published.length)}
        onPublished={imported} onDiscarded={importCancelled} onClose={() => setTransfer(undefined)} />
      <ExportGroupsDialog open={transfer === 'export'} editionId={edition.id} assignmentId={id} name={name}
        onClose={() => setTransfer(undefined)} />
    </>
  );
}
