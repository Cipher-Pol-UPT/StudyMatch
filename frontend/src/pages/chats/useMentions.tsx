import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChatMentionList, type ChatComposerProps } from '../../studymatch-ui';
import type { ChatContactData } from '../../types/chat';
import { mentionsIn } from './mentionText';

// the most offered at once
const SHOWN = 6;
// "@" at the start or after a space, then what's typed so far, right before the cursor
const TYPING = /(?:^|\s)@([^\s@]{0,30})$/;
const plain = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

// Typing @ in a group chat's box offers its other members whose first or last name starts with what's typed (#240). The arrows and Enter or Tab
// pick one, Esc closes the list, and the list closes when nobody matches. What's sent is who was picked and is still
// in the text, never read from it. Who was picked lives in the conversation with the draft, not here
export function useMentions({ members, me, draft, picked, onPick, moveCaret, photoOf }: {
  members: ChatContactData[];
  me: number;
  draft: string;
  picked: ChatContactData[];
  // the draft with the name in it, and who's picked now, saved together
  onPick: (draft: string, picked: ChatContactData[]) => void;
  moveCaret: (caret: number) => void;
  photoOf: (person: ChatContactData) => string | undefined;
}) {
  const { t } = useTranslation();
  const listId = useId();
  const [caret, setCaret] = useState(-1);
  const [active, setActive] = useState(0);
  // Esc closes it until the text changes
  const [closedAt, setClosedAt] = useState<string | null>(null);

  const typed = caret < 0 || closedAt === draft ? null : TYPING.exec(draft.slice(0, caret));
  const query = typed ? plain(typed[1]) : null;
  const options = query === null ? [] : members
    .filter(person => person.number !== me && plain(person.name).split(' ').some(word => word.startsWith(query)))
    .slice(0, SHOWN);
  const open = options.length > 0;
  const at = Math.min(active, options.length - 1);

  const pick = (person: ChatContactData) => {
    const start = caret - (typed?.[1].length ?? 0) - 1;
    const inserted = `@${person.name} `;
    onPick(draft.slice(0, start) + inserted + draft.slice(caret),
      picked.some(p => p.number === person.number) ? picked : [...picked, person]);
    setActive(0);
    // the list follows the cursor, which is now after the name
    setCaret(start + inserted.length);
    moveCaret(start + inserted.length);
  };

  const onKey = (key: string) => {
    if (key === 'ArrowDown') setActive((at + 1) % options.length);
    else if (key === 'ArrowUp') setActive((at - 1 + options.length) % options.length);
    else if (key === 'Enter' || key === 'Tab') pick(options[at]);
    else if (key === 'Escape') setClosedAt(draft);
    else return false;
    return true;
  };

  const suggestions: ChatComposerProps['suggestions'] = open ? {
    id: listId,
    activeId: `${listId}-${options[at].number}`,
    onKey,
    list: <ChatMentionList id={listId} label={t('chats.mentions.label')} active={at}
      options={options.map(person => ({ key: String(person.number), name: person.name, avatarSrc: photoOf(person),
        wearing: person.wearing, detail: t(`roles.${person.role}`) }))}
      onPick={option => pick(options.find(person => String(person.number) === option.key)!)} />,
  } : undefined;

  return {
    suggestions,
    onCaret: (next: number) => { setCaret(next); if (next >= 0 && query === null) setActive(0); },
    // who to send: the ones picked that are still in the text
    take: (text: string) => mentionsIn(text, picked),
  };
}
