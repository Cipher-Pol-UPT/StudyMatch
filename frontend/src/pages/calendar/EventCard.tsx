import { ArrowRight, CalendarDays, Clock, DoorOpen, Globe, Text, Users } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { buttonClass, Dialog } from '../../studymatch-ui';
import type { CalendarEventData } from '../../types/calendar';
import { linkOf, localDay, TYPE_COLOR, whenOf, type CalendarRole } from './calendarPeriod';

interface EventCardProps {
  event: CalendarEventData;
  role: CalendarRole;
  onClose: () => void;
}

// the small card an event opens (#358): its type, subject, day and hours, class and room, and a link to what it belongs to
export function EventCard({ event, role, onClose }: EventCardProps) {
  const { t, i18n } = useTranslation();
  const link = linkOf(role, event);
  const room = event.room?.trim();
  const mapLink = room && (event.type === 'LESSON' || event.type === 'EVALUATION_SESSION')
    ? `/map?${new URLSearchParams({ room })}`
    : undefined;
  const day = new Intl.DateTimeFormat(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' }).format(localDay(event.date));
  const rows = [
    { icon: CalendarDays, label: t('calendar.card.day'), value: day },
    { icon: Clock, label: t('calendar.card.hours'), value: whenOf(event, t('calendar.allDay')) },
    { icon: Users, label: t('calendar.card.class'), value: event.classSection },
    { icon: DoorOpen, label: t('calendar.card.room'), value: room, mapLink },
    // a StudyRoom says who can join it and what it's about (#664)
    { icon: Globe, label: t('calendar.card.who'), value: event.open === null ? null : t(event.open ? 'calendar.card.openRule' : 'calendar.card.subjectOnly') },
    { icon: Text, label: t('calendar.card.description'), value: event.description },
  ];
  return (
    <Dialog open onClose={onClose} size="sm" title={event.title}
      description={[t(`calendar.type.${event.type}`), event.open ? t('calendar.openRoom') : null, event.subject !== event.title ? event.subject : null].filter(Boolean).join(' · ')}
      className="calendar-card" footer={link && (
        <Link className={buttonClass({ variant: 'primary' })} to={link.to}>
          <span className="sm-btn__label">{t(link.label)}</span>
          <ArrowRight size={18} strokeWidth={2.25} aria-hidden />
        </Link>
      )}>
      <span className="calendar-card__type" style={{ '--calendar-color': TYPE_COLOR[event.type] } as CSSProperties} aria-hidden />
      <dl className="calendar-card__rows">
        {rows.filter(row => row.value).map(({ icon: Icon, label, value, mapLink }) => (
          <div key={label} className="calendar-card__row">
            <dt><Icon size={16} strokeWidth={2.25} aria-hidden /> {label}</dt>
            <dd>{mapLink ? (
              <span className="calendar-card__room">
                <span>{value}</span>
                <Link className="calendar-card__map-link" to={mapLink}>{t('calendar.card.showOnMap')}</Link>
              </span>
            ) : value}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
