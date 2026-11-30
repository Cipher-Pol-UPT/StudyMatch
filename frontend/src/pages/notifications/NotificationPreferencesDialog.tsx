import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError } from '../../api/errors';
import { getPreferences, setCategory, setChatLevel, setStudyRoomSuggestions } from '../../api/preferences';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { Button, ControlRow, Dialog, Select, Switch, useToast } from '../../studymatch-ui';
import { NotificationLevel, type NotificationCategory } from '../../types/enums';
import type { PreferencesData } from '../../types/preferences';

interface NotificationPreferencesDialogProps {
  open: boolean;
  onClose: () => void;
}

// what you're notified of (#459): a switch per category your role gets, the level chats follow unless they have
// their own, and a student's StudyRoom suggestions. Each change saves on its own
export function NotificationPreferencesDialog({ open, onClose }: NotificationPreferencesDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} icon={SlidersHorizontal} size="md"
      title={t('notifications.preferences.title')} description={t('notifications.preferences.intro')}
      footer={<Button onClick={onClose}>{t('notifications.preferences.done')}</Button>}>
      <Preferences />
    </Dialog>
  );
}

// only there while the dialog's open, so each time it opens it asks again
function Preferences() {
  const { t } = useTranslation();
  const toast = useToast();
  const [preferences, setPreferences] = useState<PreferencesData | null>(null);
  const [error, setError] = useState<unknown>();
  const [attempt, setAttempt] = useState(0);
  // the controls waiting for an answer, disabled until it comes
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let live = true;
    getPreferences().then(found => { if (live) setPreferences(found); }, failure => { if (live) setError(failure ?? null); });
    return () => { live = false; };
  }, [attempt]);

  if (preferences === null) {
    return <DataLoadState error={error} retry={() => { setError(undefined); setAttempt(count => count + 1); }} />;
  }

  // shows the change straight away; a failure puts back only that control, since the others may have changed since
  const save = (key: string, change: (data: PreferencesData) => PreferencesData,
    undo: (data: PreferencesData) => PreferencesData, call: () => Promise<void>) => {
    setPreferences(data => data && change(data));
    setSaving(keys => new Set(keys).add(key));
    call().then(
      () => toast.success(t('notifications.preferences.saved')),
      failure => {
        setPreferences(data => data && undo(data));
        toast.danger(isBackendError(failure) ? t(`errors.${failure.code}`, failure.params ?? {}) : t('common.unexpectedError'));
      },
    ).finally(() => setSaving(keys => {
      const left = new Set(keys);
      left.delete(key);
      return left;
    }));
  };

  const switchCategory = (category: NotificationCategory, on: boolean) => {
    const turn = (value: boolean) => (data: PreferencesData) => ({ ...data,
      categories: data.categories.map(entry => entry.category === category ? { ...entry, on: value } : entry) });
    save(category, turn(on), turn(!on), () => setCategory(category, on));
  };

  const changeChatLevel = (level: NotificationLevel) => {
    const before = preferences.chatLevel;
    if (level === before) return;
    save('chatLevel', data => ({ ...data, chatLevel: level }), data => ({ ...data, chatLevel: before }), () => setChatLevel(level));
  };

  const switchSuggestions = (on: boolean) => {
    save('suggestions', data => ({ ...data, studyRoomSuggestions: on }), data => ({ ...data, studyRoomSuggestions: !on }),
      () => setStudyRoomSuggestions(on));
  };

  return (
    <div className="notification-preferences">
      {preferences.categories.map(({ category, on }) => (
        <ControlRow key={category} title={t(`notifications.preferences.categories.${category}.title`)}
          description={t(`notifications.preferences.categories.${category}.description`)}>
          <Switch label={t(`notifications.preferences.categories.${category}.title`)} checked={on}
            disabled={saving.has(category)} onCheckedChange={next => switchCategory(category, next)} />
        </ControlRow>
      ))}
      <Select label={t('notifications.preferences.chats')} hint={t('notifications.preferences.chatsHint')}
        value={preferences.chatLevel} disabled={saving.has('chatLevel')}
        onChange={event => changeChatLevel(event.target.value as NotificationLevel)}
        options={NotificationLevel.map(level => ({ value: level, label: t(`chats.notifications.${level}`) }))} />
      {preferences.studyRoomSuggestions !== null && (
        <ControlRow title={t('notifications.preferences.suggestions')} description={t('notifications.preferences.suggestionsHint')}>
          <Switch label={t('notifications.preferences.suggestions')} checked={preferences.studyRoomSuggestions}
            disabled={saving.has('suggestions')} onCheckedChange={switchSuggestions} />
        </ControlRow>
      )}
      <p className="sm-caption">{t('notifications.preferences.alwaysOn')}</p>
    </div>
  );
}
