import { Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isBackendError } from '../../api/errors';
import { getPendingTutorRatings, rateTutor, type PendingTutorRating } from '../../api/tutorRatings';
import { useRemoteData } from '../../hooks/useRemoteData';
import { Banner, Button, Dialog, Rating, Textarea, useFormFeedback, useToast } from '../../studymatch-ui';

const UNAVAILABLE_CODES = new Set([
  'ATTENDANCE_NOT_CONFIRMED', 'RATING_WINDOW_CLOSED', 'ROOM_ALREADY_RATED', 'NOT_A_PARTICIPANT',
]);

interface TutorRatingsProps {
  now: number;
  notificationRoom?: string | null;
  onCloseNotification?: () => void;
  onRatingDialogChange?: (open: boolean) => void;
  onRated: () => void;
}

export function TutorRatings({ now, notificationRoom, onCloseNotification, onRatingDialogChange, onRated }: TutorRatingsProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const ratings = useRemoteData(`pending-ratings:${notificationRoom ?? ''}`, getPendingTutorRatings);
  const [selected, setSelected] = useState<PendingTutorRating | null>(null);
  const [removed, setRemoved] = useState<ReadonlySet<number>>(() => new Set());
  const pending = ratings.data?.filter(room => !removed.has(room.roomId) && new Date(room.closesAt).getTime() >= now) ?? [];
  const room = selected ?? pending.find(item => String(item.roomId) === notificationRoom);
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

  useEffect(() => {
    onRatingDialogChange?.(!!room);
  }, [room, onRatingDialogChange]);

  function close() {
    setSelected(null);
    if (notificationRoom) onCloseNotification?.();
  }

  async function submit(item: PendingTutorRating, stars: number, comment: string) {
    try {
      await rateTutor(item.roomId, stars, comment.trim() || null);
      toast.success(t('tutorRatings.saved'));
      onRated();
    } catch (error) {
      if (!isBackendError(error) || !UNAVAILABLE_CODES.has(error.code)) throw error;
      toast.warning(t(`errors.${error.code}`, error.params ?? {}));
    }
    setRemoved(current => new Set(current).add(item.roomId));
    close();
  }

  return (
    <>
      {ratings.error !== undefined && (
        <Banner tone="danger" action={<Button variant="secondary" onClick={ratings.retry}>{t('profile.tryAgain')}</Button>}>
          {t('tutorRatings.loadFailed')}
        </Banner>
      )}
      {notificationRoom && ratings.data && !room && (
        <Banner tone="neutral" onDismiss={close}>{t('tutorRatings.unavailable')}</Banner>
      )}
      {pending.map(item => (
        <Banner key={item.roomId} tone="warning" icon={Star}
          title={t('tutorRatings.bannerTitle', { tutor: item.tutorName })}
          action={<Button onClick={() => setSelected(item)}>{t('tutorRatings.rate')}</Button>}>
          {t('tutorRatings.bannerBody', { subject: item.subjectName, ended: date.format(new Date(item.endsAt)), deadline: date.format(new Date(item.closesAt)) })}
        </Banner>
      ))}
      {room && <RateTutorDialog key={room.roomId} room={room} onClose={close} onSubmit={submit} />}
    </>
  );
}

function RateTutorDialog({ room, onClose, onSubmit }: {
  room: PendingTutorRating;
  onClose: () => void;
  onSubmit: (room: PendingTutorRating, stars: number, comment: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const feedback = useFormFeedback();

  return (
    <Dialog open dismissible={!feedback.busy} onClose={onClose}
      title={t('tutorRatings.dialogTitle', { tutor: room.tutorName })} description={room.subjectName}>
      <form className="study-rooms__rating-form" onSubmit={event => {
        event.preventDefault();
        if (stars) void feedback.submit(() => onSubmit(room, stars, comment));
      }}>
        <Rating value={stars} readOnly={feedback.busy} onValueChange={setStars} />
        {feedback.fieldError('stars') && <Banner tone="danger">{feedback.fieldError('stars')}</Banner>}
        <Textarea label={t('tutorRatings.comment')} hint={t('tutorRatings.commentHint')} optional maxLength={500}
          value={comment} disabled={feedback.busy} onChange={event => setComment(event.target.value)}
          error={feedback.fieldError('comment')} />
        {feedback.message && <Banner tone="danger">{feedback.message}</Banner>}
        <div className="study-rooms__rating-actions">
          <Button variant="secondary" onClick={onClose} disabled={feedback.busy}>{t('tutorRatings.notNow')}</Button>
          <Button type="submit" disabled={stars === 0} loading={feedback.busy}>{t('tutorRatings.submit')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
