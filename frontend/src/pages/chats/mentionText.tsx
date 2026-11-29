import type { ReactNode } from 'react';
import { ChatMention } from '../../studymatch-ui';
import type { ChatContactData } from '../../types/chat';

// the people picked whose @name is still in the text
export const mentionsIn = (text: string, people: ChatContactData[]) => people.filter(person => text.includes(`@${person.name}`));

// a message's text with each mentioned @name marked, yours in another colour (#240). Longer names go first, so
// "@Ana Silva" isn't taken for "@Ana"
export function markMentions(text: string, mentions: ChatContactData[] | undefined, me: number): ReactNode {
  if (!mentions?.length || !text) return text;
  const byLength = [...mentions].sort((a, b) => b.name.length - a.name.length);
  const parts: ReactNode[] = [];
  let rest = text;
  while (rest) {
    const found = byLength
      .map(person => ({ person, at: rest.indexOf(`@${person.name}`) }))
      .filter(match => match.at >= 0)
      .sort((a, b) => a.at - b.at)[0];
    if (!found) break;
    if (found.at > 0) parts.push(rest.slice(0, found.at));
    const length = found.person.name.length + 1;
    parts.push(<ChatMention key={parts.length} me={found.person.number === me}>{rest.slice(found.at, found.at + length)}</ChatMention>);
    rest = rest.slice(found.at + length);
  }
  if (rest) parts.push(rest);
  return <>{parts}</>;
}
