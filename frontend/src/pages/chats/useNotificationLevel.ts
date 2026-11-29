import { Bell, BellOff, AtSign } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getNotificationLevel, setNotificationLevel } from '../../api/chats';
import { isBackendError } from '../../api/errors';
import { useToast, type MenuEntry } from '../../studymatch-ui';
import type { NotificationLevel } from '../../types/enums';

const CHOICES: { level: NotificationLevel; icon: typeof Bell }[] = [
  { level: 'ALL', icon: Bell },
  { level: 'MENTIONS', icon: AtSign },
  { level: 'NONE', icon: BellOff },
];

// the chat menu's Notifications (#238): All messages, Only @mentions or Nothing, the current one ticked. A DM
// without messages has no chat yet, so nothing to set
export function useNotificationLevel(chatId: number | null): MenuEntry[] {
  const { t } = useTranslation();
  const toast = useToast();
  // the level and the chat it's for, so another chat's never shows while this one loads
  const [loaded, setLoaded] = useState<{ chatId: number; level: NotificationLevel } | null>(null);
  const level = loaded && loaded.chatId === chatId ? loaded.level : null;

  useEffect(() => {
    if (chatId === null) return;
    let live = true;
    getNotificationLevel(chatId).then(found => { if (live) setLoaded({ chatId, level: found }); }, () => {});
    return () => { live = false; };
  }, [chatId]);

  if (chatId === null || level === null) return [];
  const pick = (next: NotificationLevel) => {
    if (next === level) return;
    setLoaded({ chatId, level: next });
    setNotificationLevel(chatId, next).then(
      () => toast.success(t(`chats.notifications.set.${next}`)),
      error => {
        setLoaded(current => current?.chatId === chatId ? { chatId, level } : current);
        toast.danger(isBackendError(error) ? t(`errors.${error.code}`, error.params ?? {}) : t('common.unexpectedError'));
      },
    );
  };
  return [
    { type: 'label', label: t('chats.notifications.title') },
    ...CHOICES.map(choice => ({ label: t(`chats.notifications.${choice.level}`), icon: choice.icon, checked: choice.level === level, onSelect: () => pick(choice.level) })),
  ];
}
