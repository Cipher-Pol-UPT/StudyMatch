import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getQueue } from '../../api/tickets';

export interface HelpdeskOpen {
  count: number;
  // what the queue page already loaded
  set: (count: number) => void;
  // asks again, after a reply or Resolve
  refresh: () => void;
}

// outside a layout (a page on its own in a test) there's no count to keep
const NONE: HelpdeskOpen = { count: 0, set: () => undefined, refresh: () => undefined };
export const HelpdeskOpenContext = createContext<HelpdeskOpen>(NONE);
export const useHelpdeskOpen = () => useContext(HelpdeskOpenContext);

// how many tickets in your queue are Open, for the side menu's Helpdesk item (#365). Asked once when the layout opens;
// the helpdesk pages keep it current, since it only changes there or when someone opens a ticket. Off for the roles
// that answer none
export function useHelpdeskOpenCount(enabled: boolean): HelpdeskOpen {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    if (!enabled) return;
    // anything but a number (a fake backend in a test) counts as none
    getQueue(0).then(queue => setCount(typeof queue?.openCount === 'number' ? queue.openCount : 0), () => undefined);
  }, [enabled]);
  useEffect(refresh, [refresh]);
  return { count: enabled ? count : 0, set: setCount, refresh };
}
