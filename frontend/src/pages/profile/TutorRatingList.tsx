import { MessageSquareText } from 'lucide-react';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { getTutorRatings } from '../../api/tutorRatings';
import { DataLoadState } from '../../components/feedback/DataLoadState';
import { useRemoteData } from '../../hooks/useRemoteData';
import { EmptyState, Rating } from '../../studymatch-ui';
import './TutorRatingList.css';

// what students said about a tutor in one subject, newest first and without who wrote it (#665). by the subject's id,
// since two subjects can share a name
export function TutorRatingList({ number, subjectId }: { number: string; subjectId: number }) {
  const { t, i18n } = useTranslation();
  const load = useCallback(() => getTutorRatings(number), [number]);
  const loaded = useRemoteData(`tutor-ratings-${number}`, load);
  if (loaded.loading || loaded.error !== undefined || !loaded.data) return <DataLoadState error={loaded.error} retry={loaded.retry} />;
  const ratings = loaded.data.filter(rating => rating.subjectId === subjectId);
  if (ratings.length === 0) return <EmptyState compact icon={MessageSquareText} title={t('profile.ratings.empty')} />;
  const date = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <section className="tutor-ratings" aria-label={t('profile.ratings.title')}>
      <h3 className="tutor-ratings__title">{t('profile.ratings.title')}</h3>
      <ul className="tutor-ratings__list">
        {ratings.map((rating, index) => (
          <li key={`${rating.ratedAt}-${index}`} className="tutor-ratings__item">
            <div className="tutor-ratings__head">
              <Rating value={rating.stars} readOnly size={14} label={t('profile.ratings.stars', { count: rating.stars })} />
              <time className="sm-caption" dateTime={rating.ratedAt}>{date.format(new Date(rating.ratedAt))}</time>
            </div>
            {rating.comment
              ? <p className="tutor-ratings__comment">{rating.comment}</p>
              : <p className="tutor-ratings__comment tutor-ratings__comment--none">{t('profile.ratings.noComment')}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
