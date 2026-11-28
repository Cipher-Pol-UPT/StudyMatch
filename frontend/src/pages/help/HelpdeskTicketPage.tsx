import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { answerTicket, getQueueTicket, resolveTicket } from '../../api/tickets';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, StatusPill, useFormFeedback, useToast } from '../../studymatch-ui';
import type { HelpdeskTicketData } from '../../types/tickets';
import { useHelpdeskOpen } from './helpdeskOpen';
import { askerOf, formatWhen, STATUS_TONE } from './ticketFormat';
import { TicketReplyForm } from './TicketReplyForm';
import { TicketThread, type ThreadMessage } from './TicketThread';
import './help.css';

// a ticket in your queue (#365): who asked, the thread, a reply box and Resolve
export function HelpdeskTicketPage({ me, myName }: { me: number; myName: string }) {
  const { t } = useTranslation();
  const id = Number(useParams().ticketId);
  const load = useCallback(() => getQueueTicket(id), [id]);
  const loaded = useRemoteData(`helpdesk-ticket-${id}`, load);
  // what a reply or Resolve answered with, newer than what was loaded
  const [changed, setChanged] = useState<HelpdeskTicketData>();
  const ticket = changed?.id === id ? changed : loaded.data;

  return (
    <div className="role-page help-ticket">
      <Link to="/helpdesk" className="help-ticket__back"><ArrowLeft size={16} aria-hidden /> {t('helpdesk.queue')}</Link>
      {loaded.loading || loaded.error !== undefined || !ticket ? (
        <DataLoadState error={loaded.error} retry={loaded.retry} />
      ) : (
        <Answer ticket={ticket} me={me} myName={myName} onChange={setChanged} />
      )}
    </div>
  );
}

function Answer({ ticket, me, myName, onChange }: { ticket: HelpdeskTicketData; me: number; myName: string; onChange: (ticket: HelpdeskTicketData) => void }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const resolving = useFormFeedback();
  // a reply or Resolve can change how many are Open
  const open = useHelpdeskOpen();
  const asker = askerOf(ticket);
  const guest = ticket.authorNumber === null;
  const resolved = ticket.status === 'RESOLVED';
  // the asker's messages stand out; the helpdesk's are drawn plain, with "You" on your own
  const messages: ThreadMessage[] = [
    { key: 'description', mine: false, name: asker, avatar: asker, role: guest ? t('help.guest') : undefined, text: ticket.description, at: ticket.createdAt },
    ...ticket.replies.map(item => {
      const fromAsker = guest ? item.authorNumber === null : item.authorNumber === ticket.authorNumber;
      const mine = item.authorNumber === me;
      return {
        key: String(item.id),
        mine: !fromAsker,
        name: mine ? t('help.you') : fromAsker ? asker : item.authorName ?? t('help.guest'),
        avatar: mine ? myName : fromAsker ? asker : item.authorName ?? t('help.guest'),
        role: !mine && item.authorRole ? t(`help.roles.${item.authorRole}`) : !mine && fromAsker && guest ? t('help.guest') : undefined,
        text: item.text,
        at: item.createdAt,
      };
    }),
  ];

  async function send(text: string) {
    onChange(await answerTicket(ticket.id, text));
    open.refresh();
    toast.success(t(guest ? 'helpdesk.answeredGuest' : 'helpdesk.answered'));
  }

  async function resolve() {
    const updated = await resolveTicket(ticket.id);
    onChange({ ...ticket, status: updated.status, updatedAt: updated.updatedAt });
    open.refresh();
    toast.success(t('helpdesk.resolved'));
  }

  return (
    <>
      <header className="help-ticket__head">
        <div>
          <h1 className="sm-h2">{ticket.subject}</h1>
          <p className="sm-caption">
            {t('helpdesk.askedBy', {
              who: ticket.authorNumber === null ? asker : `${asker} (${ticket.authorNumber})`,
              category: t(`help.categories.${ticket.category}`),
              date: formatWhen(ticket.createdAt, i18n.language),
            })}
          </p>
        </div>
        <div className="helpdesk__status">
          <StatusPill tone={STATUS_TONE[ticket.status]}>{t(`help.statuses.${ticket.status}`)}</StatusPill>
          {!resolved && (
            <Button variant="secondary" size="sm" icon={CheckCircle2} loading={resolving.busy} onClick={() => void resolving.submit(resolve)}>
              {t('helpdesk.resolve')}
            </Button>
          )}
        </div>
      </header>
      {resolving.message && <Banner tone="danger">{resolving.message}</Banner>}
      <TicketThread messages={messages} />
      <TicketReplyForm onSend={send} placeholder={t('helpdesk.replyPlaceholder')} submitLabel={t('help.sendReply')}>
        {resolved && <Banner tone="info">{t('helpdesk.resolvedNote')}</Banner>}
        {guest && <p className="sm-caption">{t('helpdesk.guestNote', { email: ticket.guestEmail })}</p>}
      </TicketReplyForm>
    </>
  );
}
