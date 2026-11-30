import { Bell, BellOff, AtSign, Settings2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getNotificationLevel, setNotificationLevel } from '../../api/chats';
import { isBackendError } from '../../api/errors';
import { useToast, type MenuEntry } from '../../studymatch-ui';
import type { NotificationLevel } from '../../types/enums';
import type { ChatLevelData } from '../../types/preferences';

const CHOICES: { level: NotificationLevel; icon: typeof Bell }[] = [
  { level: 'ALL', icon: Bell },
  { level: 'MENTIONS', icon: AtSign },
  { level: 'NONE', icon: BellOff },
];

// the chat menu's Notifications (#238): Default, which follows the chat level in the preferences (#459), then All
// messages, Only @mentions or Nothing, the current one ticked. A DM without messages has no chat yet, so nothing to set
export function useNotificationLevel(chatId: number | null): MenuEntry[] {
  const { t } = useTranslation();
  const toast = useToast();
  // the level and the chat it's for, so another chat's never shows while this one loads
  const [loaded, setLoaded] = useState<{ chatId: number; data: ChatLevelData } | null>(null);
  const current = loaded && loaded.chatId === chatId ? loaded.data : null;

  useEffect(() => {
    if (chatId === null) return;
    let live = true;
    getNotificationLevel(chatId).then(found => { if (live) setLoaded({ chatId, data: found }); }, () => {});
    return () => { live = false; };
  }, [chatId]);

  if (chatId === null || current === null) return [];
  // null is Default. picking the level Default has still gives the chat its own, so it stays when the default changes
  const pick = (next: NotificationLevel | null) => {
    if (next === null ? current.followsDefault : !current.followsDefault && next === current.level) return;
    const level = next ?? current.defaultLevel;
    setLoaded({ chatId, data: { ...current, level, followsDefault: next === null } });
    setNotificationLevel(chatId, next).then(
      () => toast.success(next === null
        ? t('chats.notifications.set.DEFAULT', { level: t(`chats.notifications.${level}`) })
        : t(`chats.notifications.set.${next}`)),
      error => {
        setLoaded(latest => latest?.chatId === chatId ? { chatId, data: current } : latest);
        toast.danger(isBackendError(error) ? t(`errors.${error.code}`, error.params ?? {}) : t('common.unexpectedError'));
      },
    );
  };
  return [
    { type: 'label', label: t('chats.notifications.title') },
    { label: t('chats.notifications.DEFAULT', { level: t(`chats.notifications.${current.defaultLevel}`) }), icon: Settings2,
      checked: current.followsDefault, onSelect: () => pick(null) },
    ...CHOICES.map(choice => ({ label: t(`chats.notifications.${choice.level}`), icon: choice.icon,
      checked: !current.followsDefault && choice.level === current.level, onSelect: () => pick(choice.level) })),
  ];
}
