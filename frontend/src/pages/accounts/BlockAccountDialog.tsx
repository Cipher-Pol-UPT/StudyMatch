import { ShieldOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { blockAccount, getBlockImpact } from '../../api/accounts';
import { isBackendError } from '../../api/errors';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Dialog, Spinner, Textarea, useFormFeedback } from '../../studymatch-ui';
import type { AccountSummaryData, BlockedAccountData, BlockImpactData } from '../../types/accounts';
import { yearLabel } from '../student/subjects/yearLabel';

export interface BlockAccountDialogProps {
  account: AccountSummaryData;
  onClose: () => void;
  onBlocked: (blocked: BlockedAccountData) => void;
}

// what blocking cancels, from the backend, and the reason; a teacher with subjects this year is a warning only
export function BlockAccountDialog({ account, onClose, onBlocked }: BlockAccountDialogProps) {
  const { t } = useTranslation();
  const load = useCallback(() => getBlockImpact(account.number), [account.number]);
  const impact = useRemoteData(`block-impact-${account.number}`, load);
  const feedback = useFormFeedback();
  const [reason, setReason] = useState('');
  const [missing, setMissing] = useState(false);
  const reasonLabel = t('fields.reason');

  async function block() {
    if (!reason.trim()) {
      setMissing(true);
      return;
    }
    onBlocked(await blockAccount(account.number, reason.trim()));
  }

  return (
    <Dialog open onClose={feedback.busy ? () => {} : onClose} icon={ShieldOff} iconTone="danger"
      title={t('accounts.blockTitle', { name: account.name })}
      description={`${account.institutionalEmail} · ${t(`roles.${account.role}`)}`}>
      <form className="accounts-block" noValidate onSubmit={event => { event.preventDefault(); void feedback.submit(block); }}>
        {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
        {impact.error !== undefined ? (
          <Banner tone="danger">
            {isBackendError(impact.error) ? t(`errors.${impact.error.code}`, impact.error.params ?? {}) : t('common.unexpectedError')}
          </Banner>
        ) : impact.data ? (
          <Impact impact={impact.data} />
        ) : (
          <div className="accounts-block__loading"><Spinner /></div>
        )}
        <Textarea label={reasonLabel} placeholder={t('accounts.reasonPlaceholder')} value={reason} maxLength={500} required
          disabled={feedback.busy} error={missing ? t('common.required', { field: reasonLabel }) : feedback.fieldError('reason')}
          onChange={event => { setReason(event.target.value); setMissing(false); }} />
        <div className="accounts-block__actions">
          <Button variant="ghost" onClick={onClose} disabled={feedback.busy}>{t('common.cancel')}</Button>
          <Button type="submit" variant="danger-solid" icon={ShieldOff} loading={feedback.busy} disabled={!impact.data}>
            {t('accounts.block')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function Impact({ impact }: { impact: BlockImpactData }) {
  const { t } = useTranslation();
  const editions = impact.currentEditions;
  return (
    <>
      <div className="accounts-impact">
        <p>{t('accounts.impactTitle')}</p>
        <ul>
          <li>{t('accounts.impactLogin')}</li>
          <li>{t('accounts.impactStudyRooms', { count: impact.upcomingStudyRooms })}</li>
          <li>{t('accounts.impactApplications', { count: impact.pendingTutorApplications })}</li>
        </ul>
      </div>
      {editions.length > 0 && (
        <Banner tone="warning" title={t('accounts.teacherWarning', { name: impact.account.name, count: editions.length })}>
          <ul className="accounts-impact__editions">
            {editions.map(edition => (
              <li key={edition.id}>{edition.subject.code} · {edition.subject.name} ({yearLabel(edition.academicYear)})</li>
            ))}
          </ul>
          <p>{t('accounts.teacherWarningBody')}</p>
        </Banner>
      )}
    </>
  );
}
