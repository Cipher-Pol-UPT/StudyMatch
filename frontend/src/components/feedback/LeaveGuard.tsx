import { useContext, useEffect, useRef } from 'react';
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom';
import { ConfirmDialog } from '../../studymatch-ui';

interface LeaveGuardProps {
  // there are changes not saved
  when: boolean;
  title: string;
  text: string;
  leave: string;
  stay: string;
}

// changes not saved (#662): leaving for another page asks first, whether it's a link, a menu that navigates or the
// browser's Back, and closing or reloading the tab gets the browser's own question. The asking needs the app's data
// router, so a page rendered on its own (a test with a plain router) only gets the browser's question
export function LeaveGuard({ when, ...texts }: LeaveGuardProps) {
  const dataRouter = useContext(UNSAFE_DataRouterContext);
  useEffect(() => {
    if (!when) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [when]);
  return dataRouter ? <AskBeforeLeaving when={when} {...texts} /> : null;
}

function AskBeforeLeaving({ when, title, text, leave, stay }: LeaveGuardProps) {
  // only another page: the same page with other filters in the address isn't leaving
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname);
  // the dialog closes itself after Leave, which mustn't undo the navigation it just let through
  const leaving = useRef(false);
  return (
    <ConfirmDialog open={blocker.state === 'blocked'} tone="danger" title={title} description={text}
      confirmLabel={leave} cancelLabel={stay}
      onConfirm={() => {
        leaving.current = true;
        blocker.proceed?.();
      }}
      onClose={() => {
        if (!leaving.current) blocker.reset?.();
        leaving.current = false;
      }} />
  );
}
