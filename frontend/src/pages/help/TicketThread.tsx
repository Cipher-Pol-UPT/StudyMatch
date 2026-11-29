import { useTranslation } from 'react-i18next';
import { Avatar } from '../../studymatch-ui';
import { formatWhen } from './ticketFormat';

export interface ThreadMessage {
  key: string;
  // written by whoever is reading, drawn plain; the other side stands out
  mine: boolean;
  name: string;
  // whose initials the avatar shows
  avatar: string;
  role?: string;
  text: string;
  at: string;
}

// a ticket's conversation, oldest first: the asker's description, then the replies (#363, #365)
export function TicketThread({ messages }: { messages: ThreadMessage[] }) {
  const { t, i18n } = useTranslation();
  return (
    <ol className="help-thread" aria-label={t('help.thread')}>
      {messages.map(message => (
        <li key={message.key} className="help-thread__item" data-mine={message.mine}>
          <Avatar name={message.avatar} size={36} />
          <div className="help-thread__body">
            <p className="help-thread__who">
              <b>{message.name}</b>
              {message.role && <span>{message.role}</span>}
              <time dateTime={message.at}>{formatWhen(message.at, i18n.language)}</time>
            </p>
            <p className="help-thread__text">{message.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
