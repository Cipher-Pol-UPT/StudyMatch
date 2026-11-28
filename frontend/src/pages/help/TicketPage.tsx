import { ArrowLeft } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { getTicket, replyToTicket } from '../../api/tickets';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import type { TicketData } from '../../types/tickets';
import { AuthorTicket } from './AuthorTicket';
import type { ThreadMessage } from './TicketThread';
import './help.css';

// one of your tickets: what you wrote, the answers under it and a reply box (#363)
export function TicketPage({ me, myName }: { me: number; myName: string }) {
  const { t } = useTranslation();
  const id = Number(useParams().ticketId);
  const load = useCallback(() => getTicket(id), [id]);
  const loaded = useRemoteData(`ticket-${id}`, load);
  // the thread a reply answered with, newer than what was loaded
  const [replied, setReplied] = useState<TicketData>();
  const ticket = replied ?? loaded.data;

  return (
    <div className="role-page help-ticket">
      <Link to="/help" className="help-ticket__back"><ArrowLeft size={16} aria-hidden /> {t('help.mine')}</Link>
      {loaded.loading || loaded.error !== undefined || !ticket ? (
        <DataLoadState error={loaded.error} retry={loaded.retry} />
      ) : (
        <Thread ticket={ticket} me={me} myName={myName} onReplied={setReplied} />
      )}
    </div>
  );
}

function Thread({ ticket, me, myName, onReplied }: { ticket: TicketData; me: number; myName: string; onReplied: (ticket: TicketData) => void }) {
  const { t } = useTranslation();
  const you = t('help.you');
  // what you wrote when opening it comes first, then the replies in order
  const messages: ThreadMessage[] = [
    { key: 'description', mine: true, name: you, avatar: myName, text: ticket.description, at: ticket.createdAt },
    ...ticket.replies.map(reply => ({
      key: String(reply.id),
      mine: reply.authorNumber === me,
      name: reply.authorNumber === me ? you : reply.authorName ?? t('help.guest'),
      avatar: reply.authorNumber === me ? myName : reply.authorName ?? t('help.guest'),
      role: reply.authorNumber !== me && reply.authorRole ? t(`help.roles.${reply.authorRole}`) : undefined,
      text: reply.text,
      at: reply.createdAt,
    })),
  ];

  return <AuthorTicket ticket={ticket} messages={messages} onReply={async text => onReplied(await replyToTicket(ticket.id, text))} />;
}
