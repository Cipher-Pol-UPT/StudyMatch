import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { logout } from '../../api/auth';
import { isBackendError } from '../../api/errors';
import { useToast } from '../../studymatch-ui';
import { leaveFailed, mayLeave } from '../feedback/leaveQuestion';

// stays logged in if the server didn't end the session, unless it had already expired. a page with changes not saved
// asks first, and staying keeps the session (#662)
export function useSignOut(onSignedOut: () => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function signOut() {
    if (pending.current) return;
    pending.current = true;
    if (!(await mayLeave())) {
      pending.current = false;
      return;
    }
    setBusy(true);
    try {
      await logout();
    } catch (error) {
      if (!isBackendError(error) || error.code !== 'UNAUTHENTICATED') {
        toast.danger(t('workspace.logoutFailed'));
        leaveFailed();
        pending.current = false;
        setBusy(false);
        return;
      }
    }
    onSignedOut();
  }

  return { signOut, busy };
}
