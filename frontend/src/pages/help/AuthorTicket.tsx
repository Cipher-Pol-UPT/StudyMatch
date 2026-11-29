import { Banner, StatusPill } from '../../studymatch-ui';
import { useTranslation } from 'react-i18next';
import type { TicketData } from '../../types/tickets';
import { formatWhen, STATUS_TONE } from './ticketFormat';
import { TicketReplyForm } from './TicketReplyForm';
import { TicketThread, type ThreadMessage } from './TicketThread';

interface AuthorTicketProps {
  ticket: TicketData;
  messages: ThreadMessage[];
  // sends the reply, already trimmed
  onReply: (text: string) => Promise<void>;
  titleClassName?: string;
}

// a ticket as the person who asked sees it, logged in (#363) or by their private link (#367): the subject, the thread
// and a reply box, which reopens a resolved ticket
export function AuthorTicket({ ticket, messages, onReply, titleClassName = 'sm-h2' }: AuthorTicketProps) {
  const { t, i18n } = useTranslation();
  const resolved = ticket.status === 'RESOLVED';
  return (
    <>
      <header className="help-ticket__head">
        <div>
          <h1 className={titleClassName}>{ticket.subject}</h1>
          <p className="sm-caption">{t('help.openedOn', { category: t(`help.categories.${ticket.category}`), date: formatWhen(ticket.createdAt, i18n.language) })}</p>
        </div>
        <StatusPill tone={STATUS_TONE[ticket.status]}>{t(`help.statuses.${ticket.status}`)}</StatusPill>
      </header>
      <TicketThread messages={messages} />
      <TicketReplyForm onSend={onReply} placeholder={t('help.replyPlaceholder')} submitLabel={t(resolved ? 'help.replyReopen' : 'help.sendReply')}>
        {resolved && <Banner tone="info">{t('help.reopens')}</Banner>}
      </TicketReplyForm>
    </>
  );
}
