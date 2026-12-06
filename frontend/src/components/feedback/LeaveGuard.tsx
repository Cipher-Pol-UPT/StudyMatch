import { useEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import { ConfirmDialog } from '../../studymatch-ui';
import { setLeaveQuestion } from './leaveQuestion';

interface LeaveGuardProps {
  // there are changes not saved
  when: boolean;
  title: string;
  text: string;
  leave: string;
  stay: string;
}

// changes not saved (#662): leaving for another page asks first, whether it's a link, a menu that navigates or the
// browser's Back (useBlocker, so the app needs its data router), Log out asks through mayLeave, and closing or
// reloading the tab gets the browser's own question
export function LeaveGuard({ when, title, text, leave, stay }: LeaveGuardProps) {
  // once the person chose to leave, nothing more is blocked, like the move to the login page after Log out
  const allowed = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    when && !allowed.current && currentLocation.pathname !== nextLocation.pathname);
  // Log out waiting for the answer
  const [answer, setAnswer] = useState<((leave: boolean) => void) | null>(null);

  useEffect(() => {
    if (!when) return;
    allowed.current = false;
    const onUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // older browsers only ask when it's set
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onUnload);
    setLeaveQuestion({
      ask: () => new Promise<boolean>(resolve => setAnswer(() => resolve)),
      // Log out failed after Leave: the marks are still here, so the next link or Back asks again
      stayed: () => { allowed.current = false; },
    });
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      setLeaveQuestion(null);
    };
  }, [when]);

  const decide = (leaving: boolean) => {
    if (leaving) allowed.current = true;
    if (answer) {
      answer(leaving);
      setAnswer(null);
    } else if (leaving) blocker.proceed?.();
    else blocker.reset?.();
  };

  return (
    <ConfirmDialog open={blocker.state === 'blocked' || answer !== null} tone="danger" title={title} description={text}
      confirmLabel={leave} cancelLabel={stay}
      onConfirm={() => decide(true)}
      // the dialog also closes itself after Leave, which mustn't undo it
      onClose={() => { if (!allowed.current) decide(false); }} />
  );
}
