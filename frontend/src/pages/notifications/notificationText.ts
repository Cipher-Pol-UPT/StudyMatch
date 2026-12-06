import type { TFunction } from 'i18next';
import { ArrowRightLeft, Award, CalendarClock, CalendarPlus, CalendarX, CalendarX2, CircleAlert, CircleCheck, ClipboardCheck, ClipboardList, GraduationCap, LogOut, MessageCircle, MessageSquareReply, PencilLine, Star, Target, TriangleAlert, UserCheck, UserRoundCheck, UserRoundX, Users, UsersRound } from 'lucide-react';
import type { IconComponent, NotificationItem } from '../../studymatch-ui';
import type { NotificationType, Role } from '../../types/enums';
import type { NotificationData } from '../../types/notifications';

const LOOK: Record<NotificationType, { icon: IconComponent; tone: NonNullable<NotificationItem['tone']> }> = {
  ACCOUNT_UNBLOCKED: { icon: UserCheck, tone: 'success' },
  TUTOR_APPLICATION_SUBMITTED: { icon: ClipboardCheck, tone: 'violet' },
  TUTOR_APPLICATION_APPROVED: { icon: UserRoundCheck, tone: 'success' },
  TUTOR_APPLICATION_REJECTED: { icon: UserRoundX, tone: 'danger' },
  STUDYROOM_LEFT: { icon: LogOut, tone: 'warning' },
  STUDYROOM_UPDATED: { icon: CalendarClock, tone: 'info' },
  STUDYROOM_CANCELLED: { icon: CalendarX, tone: 'danger' },
  STUDYROOM_RATING_OPEN: { icon: Star, tone: 'warning' },
  ACHIEVEMENT_EARNED: { icon: Award, tone: 'violet' },
  MISSION_COMPLETED: { icon: Target, tone: 'success' },
  GROUP_PUBLISHED: { icon: Users, tone: 'success' },
  GROUP_UPDATED: { icon: UsersRound, tone: 'info' },
  TICKET_ANSWERED: { icon: MessageSquareReply, tone: 'info' },
  TICKET_RESOLVED: { icon: CircleCheck, tone: 'success' },
  CHAT_MESSAGES: { icon: MessageCircle, tone: 'info' },
  GRADE_GIVEN: { icon: ClipboardList, tone: 'info' },
  GRADE_CHANGED: { icon: PencilLine, tone: 'warning' },
  FINAL_GRADE_SET: { icon: GraduationCap, tone: 'success' },
  SCHEDULE_PUBLISHED: { icon: CalendarClock, tone: 'info' },
  EVALUATION_SESSION_SCHEDULED: { icon: CalendarPlus, tone: 'info' },
  EVALUATION_SESSION_CHANGED: { icon: CalendarClock, tone: 'warning' },
  EVALUATION_SESSION_CANCELLED: { icon: CalendarX, tone: 'danger' },
  CLASS_MOVED: { icon: ArrowRightLeft, tone: 'warning' },
  CLASS_MOVE_REJECTED: { icon: CalendarX2, tone: 'info' },
  ATTENDANCE_WARNING: { icon: TriangleAlert, tone: 'warning' },
  ATTENDANCE_BELOW_MINIMUM: { icon: CircleAlert, tone: 'danger' },
};

const ATTENDANCE = new Set<NotificationType>(['ATTENDANCE_WARNING', 'ATTENDANCE_BELOW_MINIMUM']);

// the params the backend sends as dates, shown in the user's language
const DATES = new Set(['startsAt', 'endsAt']);
const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

// the title and the line under it, in the user's language, from the type and its params
export function messageOf(notification: NotificationData, t: TFunction, language: string) {
  const when = new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const time = new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' });
  const params: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(notification.params ?? {})) {
    if (DATES.has(key) && typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
      params[key] = (key === 'endsAt' ? time : when).format(new Date(value));
    } else params[key] = value;
  }
  // a weekday like MONDAY, as the user's language names it: 1 January 2024 was a Monday
  if (typeof params.day === 'string' && WEEKDAYS.includes(params.day)) {
    params.day = new Intl.DateTimeFormat(language, { weekday: 'long' }).format(new Date(2024, 0, 1 + WEEKDAYS.indexOf(params.day)));
  }
  if (typeof params.achievement === 'string') params.achievement = t(`achievements.${params.achievement}.name`);
  if (typeof params.mission === 'string') params.mission = t(`missions.catalogue.${params.mission}.title`);
  // an academic year as the rest of the app writes it, 2026/2027
  if (typeof params.startYear === 'number') params.year = t('daysOff.year', { from: params.startYear, to: params.startYear + 1 });
  const key = `notifications.types.${notification.type}`;
  const reason = typeof params.reason === 'string' && params.reason ? ` ${t('notifications.reason', { reason: params.reason })}` : '';
  return { title: t(`${key}.title`, params), body: t(`${key}.body`, params) + reason };
}

// "5 min ago", "3 h ago", "2 days ago", then the date
export function timeOf(createdAt: string, language: string, now = new Date()) {
  const date = new Date(createdAt);
  const minutes = Math.round((now.getTime() - date.getTime()) / 60000);
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto', style: 'short' });
  if (minutes < 60) return relative.format(-Math.max(minutes, 0), 'minute');
  if (minutes < 24 * 60) return relative.format(-Math.round(minutes / 60), 'hour');
  if (minutes < 7 * 24 * 60) return relative.format(-Math.round(minutes / (24 * 60)), 'day');
  return new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function itemOf(notification: NotificationData, t: TFunction, language: string, path: string | null): NotificationItem {
  const { title, body } = messageOf(notification, t, language);
  const look = LOOK[notification.type] ?? { icon: Award, tone: 'violet' };
  return { id: String(notification.id), title, body, time: timeOf(notification.createdAt, language), read: notification.read, clickable: path !== null, ...look };
}

// the page a notification opens for this role, or null when it opens nothing. A group's notification opens Study
// groups, where the student's groups go; a teacher's tutor application opens their applications
export function pathOf(notification: NotificationData, role: Role): string | null {
  // the published timetable is a whole-semester event with no single target: it opens the student's subjects or
  // the availability the schedule came from
  if (notification.type === 'SCHEDULE_PUBLISHED') {
    return role === 'STUDENT' ? '/subjects' : role === 'TEACHER' ? '/availability' : null;
  }
  switch (notification.target) {
    case 'STUDYROOM': return role === 'STUDENT' && notification.type === 'STUDYROOM_RATING_OPEN' && notification.targetId !== null
      ? `/study-rooms?rate=${notification.targetId}` : '/study-rooms';
    case 'ASSIGNMENT': return '/groups';
    case 'TUTOR_APPLICATION': {
      if (role !== 'TEACHER') return '/study-rooms';
      const subjectId = notification.params?.subjectId;
      return typeof subjectId === 'number' ? `/tutor-applications?subjectId=${subjectId}` : '/tutor-applications';
    }
    case 'ACHIEVEMENT': return '/achievements';
    case 'MISSION': return '/missions';
    case 'TICKET': return notification.targetId === null ? '/help' : `/help/${notification.targetId}`;
    case 'CHAT': return notification.targetId === null ? '/chats' : `/chats/open/${notification.targetId}`;
    // grades, evaluation sessions and class moves point at the subject edition; the attendance warnings open the
    // student's profile instead
    case 'SUBJECT_EDITION': {
      if (notification.targetId === null) return null;
      if (ATTENDANCE.has(notification.type)) return `/profile#attendance-${notification.targetId}`;
      if (role === 'STUDENT') return `/subjects/${notification.targetId}`;
      if (role === 'TEACHER') return '/availability';
      return null;
    }
    default: return null;
  }
}
