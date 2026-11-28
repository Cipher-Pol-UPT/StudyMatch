import { getQueue } from '../../api/tickets';
import type { QueueData } from '../../types/tickets';

// the whole queue, page after page, so it can be filtered here: the backend doesn't filter it (#365)
export async function getWholeQueue(): Promise<QueueData> {
  const first = await getQueue(0);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.tickets.totalPages - 1) }, (_, index) => getQueue(index + 1)));
  const content = [first, ...rest].flatMap(page => page.tickets.content);
  return { openCount: first.openCount, tickets: { ...first.tickets, content, page: 0, size: content.length, totalPages: 1 } };
}
