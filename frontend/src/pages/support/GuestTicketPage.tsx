import { CircleAlert, LinkIcon, RefreshCw } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { isBackendError } from '../../api/errors';
import { getGuestTicket, replyAsGuest } from '../../api/support';
import { useRemoteData } from '../../hooks/useRemoteData';
import { AuthLayout, AuthStatus, Button, Spinner, ThemeSwitcher } from '../../studymatch-ui';
import type { TicketData } from '../../types/tickets';
import { AuthorTicket } from '../help/AuthorTicket';
import type { ThreadMessage } from '../help/TicketThread';
import { CONTACT_SUPPORT_PATH } from '../login/LoginPage';
import '../help/help.css';
import './support.css';

// public, what the link in a guest's email opens (#367): their ticket's thread and a reply box, without logging in.
// Each email has a new link and the old one stops working, so an unknown link says to use the latest one
export function GuestTicketPage() {
  const { t } = useTranslation();
  const { token = '' } = useParams();
  const load = useCallback(() => getGuestTicket(token), [token]);
  const loaded = useRemoteData(`guest-ticket-${token}`, load);
  // the thread a reply answered with, newer than what was loaded
  const [replied, setReplied] = useState<TicketData>();
  const ticket = replied ?? loaded.data;
  const gone = isBackendError(loaded.error) && loaded.error.code === 'NOT_FOUND';

  return (
    <AuthLayout centerBrand hideFooter topRight={<ThemeSwitcher />} headline={t('support.headline')} tagline={null}>
      {gone ? (
        <LinkGone />
      ) : loaded.error !== undefined ? (
        <AuthStatus icon={CircleAlert} tone="danger" title={t('common.unexpectedError')}
          actions={<Button variant="secondary" icon={RefreshCw} onClick={loaded.retry}>{t('profile.tryAgain')}</Button>} />
      ) : !ticket ? (
        <div className="support__loading"><Spinner /></div>
      ) : (
        <GuestThread ticket={ticket} token={token} onReplied={setReplied} />
      )}
    </AuthLayout>
  );
}

function LinkGone() {
  const { t } = useTranslation();
  return (
    <AuthStatus icon={LinkIcon} title={t('support.gone')}
      actions={<a className="sm-auth__link" href={CONTACT_SUPPORT_PATH}>{t('support.link')}</a>}>
      <p>{t('support.goneBody')}</p>
    </AuthStatus>
  );
}

function GuestThread({ ticket, token, onReplied }: { ticket: TicketData; token: string; onReplied: (ticket: TicketData) => void }) {
  const { t } = useTranslation();
  const [gone, setGone] = useState(false);
  const you = t('help.you');
  // the guest's own messages have no author; the helpdesk's stand out
  const messages: ThreadMessage[] = [
    { key: 'description', mine: true, name: you, avatar: you, text: ticket.description, at: ticket.createdAt },
    ...ticket.replies.map(reply => ({
      key: String(reply.id),
      mine: reply.authorNumber === null,
      name: reply.authorNumber === null ? you : reply.authorName ?? t('help.guest'),
      avatar: reply.authorNumber === null ? you : reply.authorName ?? t('help.guest'),
      role: reply.authorRole ? t(`help.roles.${reply.authorRole}`) : undefined,
      text: reply.text,
      at: reply.createdAt,
    })),
  ];

  async function reply(text: string) {
    try {
      onReplied(await replyAsGuest(token, text));
    } catch (error) {
      // answered since this page opened: a newer email has the link that works now
      if (isBackendError(error) && error.code === 'NOT_FOUND') setGone(true);
      else throw error;
    }
  }

  if (gone) return <LinkGone />;
  return <div className="support"><AuthorTicket ticket={ticket} messages={messages} onReply={reply} titleClassName="sm-h3" /></div>;
}
