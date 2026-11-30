import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { Button, Card, NotificationList, Segmented, type NotificationItem } from '../../studymatch-ui';
import { NotificationPreferencesDialog } from './NotificationPreferencesDialog';
import { itemOf, pathOf } from './notificationText';
import { useNotifications } from './notificationCenter';
import './notifications.css';

type Show = 'all' | 'unread';

// every notification, newest first, 20 at a time (#145)
export function NotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { items, error, unread, role, hasMore, loadingMore, loadMore, retry, markRead, markAllRead } = useNotifications();
  const [show, setShow] = useState<Show>('all');
  // Staff and Admin have nothing to switch (#459)
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  // the unread ones of the pages already loaded; "Show older" brings more
  const shown = (items ?? []).filter(notification => show === 'all' || !notification.read);

  const open = (item: NotificationItem) => {
    const notification = items?.find(candidate => String(candidate.id) === item.id);
    if (!notification) return;
    markRead(notification);
    const path = pathOf(notification, role);
    if (path) navigate(path);
  };

  return (
    <div className="role-page notifications-page">
      <header className="notifications-page__header">
        <div>
          <h1 className="sm-h2">{t('notifications.title')}</h1>
          <p className="sm-caption">{t('notifications.intro')}</p>
        </div>
        {(role === 'STUDENT' || role === 'TEACHER') && (
          <Button variant="secondary" size="sm" icon={SlidersHorizontal} onClick={() => setPreferencesOpen(true)}>
            {t('notifications.preferences.open')}
          </Button>
        )}
      </header>
      <NotificationPreferencesDialog open={preferencesOpen} onClose={() => setPreferencesOpen(false)} />
      {items === null ? (
        <DataLoadState error={error} retry={retry} />
      ) : (
        <Card className="notifications-page__card">
          <NotificationList items={shown.map(notification => itemOf(notification, t, i18n.language, pathOf(notification, role)))} count={unread} showCount={false}
            title={<Segmented<Show> label={t('notifications.show')} size="sm" value={show} onValueChange={setShow} options={[
              { value: 'all', label: t('notifications.all') },
              { value: 'unread', label: unread ? t('notifications.unreadCount', { count: unread }) : t('notifications.unread') },
            ]} />}
            emptyText={show === 'unread' && items.length ? t('notifications.noUnread') : t('notifications.empty')}
            onItemClick={open} onMarkAllRead={markAllRead}
            footer={hasMore && <Button variant="ghost" size="sm" loading={loadingMore} onClick={loadMore}>{t('notifications.older')}</Button>} />
        </Card>
      )}
    </div>
  );
}
