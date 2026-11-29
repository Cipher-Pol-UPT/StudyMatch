import { CalendarArrowDown, Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getCalendarSubscription, newCalendarSubscription } from '../../api/calendar';
import { isBackendError } from '../../api/errors';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, ConfirmDialog, Dialog, Spinner, TextField, useFormFeedback, useToast } from '../../studymatch-ui';
import type { CalendarSubscription } from '../../types/calendar';
import './subscribeCalendar.css';

// the Subscribe button for the calendar (#455), with its dialog
export function SubscribeCalendarButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" icon={CalendarArrowDown} onClick={() => setOpen(true)}>
        {t('calendarSubscription.subscribe')}
      </Button>
      <SubscribeCalendarDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export interface SubscribeCalendarDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SubscribeCalendarDialog({ open, onClose }: SubscribeCalendarDialogProps) {
  const { t } = useTranslation();
  // the new link only comes back once, so the dialog stays open until it does
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onClose={onClose} dismissible={!busy} size="sm" icon={CalendarArrowDown} title={t('calendarSubscription.title')}
      description={t('calendarSubscription.description')}>
      {/* asks again every time it opens, and a link shown before is gone */}
      {open && <SubscribeCalendarContent onClose={onClose} onBusy={setBusy} />}
    </Dialog>
  );
}

function SubscribeCalendarContent({ onClose, onBusy }: { onClose: () => void; onBusy: (busy: boolean) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const feedback = useFormFeedback();
  const loaded = useRemoteData('calendar/subscription', getCalendarSubscription);
  // a link just made replaces what was loaded, and a newer one replaces it
  const [made, setMade] = useState<CalendarSubscription | null>(null);
  const [confirming, setConfirming] = useState(false);
  const subscription = made ?? loaded.data ?? null;

  async function newLink() {
    onBusy(true);
    try {
      await feedback.submit(async () => setMade(await newCalendarSubscription()));
    } finally {
      onBusy(false);
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('calendarSubscription.copied'));
    } catch {
      toast.danger(t('calendarSubscription.copyFailed'));
    }
  }

  const url = subscription?.url;
  return (
    <div className="subscribe-calendar">
      {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
      {loaded.error !== undefined && !made && (
        <Banner tone="danger">
          {isBackendError(loaded.error) ? t(`errors.${loaded.error.code}`, loaded.error.params ?? {}) : t('common.unexpectedError')}
        </Banner>
      )}
      {loaded.loading && <Spinner label={t('ui.loading')} />}

      {url && (
        <>
          <div className="subscribe-calendar__link">
            <TextField label={t('calendarSubscription.link')} value={url} readOnly
              hint={t('calendarSubscription.linkHint')} onFocus={event => event.target.select()} />
            <Button icon={Copy} onClick={() => void copy(url)}>{t('calendarSubscription.copy')}</Button>
          </div>
          <div className="subscribe-calendar__steps">
            <h3>{t('calendarSubscription.google')}</h3>
            <p>{t('calendarSubscription.googleSteps')}</p>
            <h3>{t('calendarSubscription.apple')}</h3>
            <p>{t('calendarSubscription.appleSteps')}</p>
          </div>
        </>
      )}
      {subscription && !url && (
        <p className="subscribe-calendar__note">
          {t(subscription.subscribed ? 'calendarSubscription.hidden' : 'calendarSubscription.none')}
        </p>
      )}

      <div className="subscribe-calendar__actions">
        <Button variant="secondary" disabled={feedback.busy} onClick={onClose}>{t('ui.close')}</Button>
        {subscription && (
          subscription.subscribed
            ? <Button variant="outline" icon={RefreshCw} loading={feedback.busy} onClick={() => setConfirming(true)}>{t('calendarSubscription.newLink')}</Button>
            : <Button icon={CalendarArrowDown} loading={feedback.busy} onClick={() => void newLink()}>{t('calendarSubscription.makeLink')}</Button>
        )}
      </div>

      <ConfirmDialog open={confirming} onClose={() => setConfirming(false)} tone="danger"
        title={t('calendarSubscription.confirmTitle')} description={t('calendarSubscription.confirmBody')}
        confirmLabel={t('calendarSubscription.newLink')}
        onConfirm={async () => { setConfirming(false); await newLink(); }} />
    </div>
  );
}
