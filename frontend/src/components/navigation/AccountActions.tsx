import { Bell, CalendarArrowDown, KeyRound, LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Avatar, Menu, ThemeSwitcher, useToast } from '../../studymatch-ui';
import type { CurrentUser } from '../../types/currentUser';
import { SubscribeCalendarDialog } from '../calendar/SubscribeCalendar';
import './accountActions.css';
import { NotificationsBell } from '../../pages/notifications/NotificationsBell';
import { useSignOut } from './useSignOut';
import { SettingsDialog } from './SettingsDialog';

interface AccountActionsProps {
  user: CurrentUser;
  onLoggedOut: () => void;
}

// Account controls for the new role areas. The existing StudentArea keeps its own menu.
export function AccountActions({ user, onLoggedOut }: AccountActionsProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { signOut, busy } = useSignOut(() => {
    onLoggedOut();
    toast.success(t('workspace.loggedOut'));
  });
  // teachers have no calendar page yet (#358), so their subscription is here; Staff and Admin have no calendar
  const [subscribing, setSubscribing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const calendar = user.role === 'TEACHER'
    ? [{ label: t('calendarSubscription.title'), icon: CalendarArrowDown, onSelect: () => setSubscribing(true) }]
    : [];

  return (
    <div className="account-actions">
      <NotificationsBell />
      <ThemeSwitcher />
      <Menu
        label={t('nav.accountMenu')}
        trigger={
          <button type="button" className="role-account__trigger" aria-label={t('nav.accountMenu')}>
            <Avatar name={user.name} size={36} />
          </button>
        }
        items={[
          { type: 'label', label: user.name },
          { label: t('nav.settings'), icon: Settings, onSelect: () => setSettingsOpen(true) },
          { label: t('auth.changePassword'), icon: KeyRound, onSelect: () => navigate('/change-password') },
          { label: t('nav.notifications'), icon: Bell, onSelect: () => navigate('/notifications') },
          ...calendar,
          { type: 'separator' },
          { label: t('nav.logout'), icon: LogOut, danger: true, disabled: busy, onSelect: () => { void signOut(); } },
        ]}
      />
      <SubscribeCalendarDialog open={subscribing} onClose={() => setSubscribing(false)} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
