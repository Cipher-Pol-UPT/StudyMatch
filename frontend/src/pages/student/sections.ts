import { Bell, BookOpen, CalendarDays, FilePenLine, FolderOpen, GraduationCap, KeyRound, LifeBuoy, Map as MapIcon, MessagesSquare, ShoppingBag, Target, User, Users } from 'lucide-react';
import type { IconComponent } from '../../studymatch-ui';

export interface Section {
  key: string;
  path: string;
  icon: IconComponent;
  color?: string;
  bg?: string;
  // has a real page; the others open a "coming soon" placeholder
  ready?: boolean;
}

// in the teacher's order (#672): the subjects, the calendar, the group work, grades, the map, chats, then what's only
// a student's, and Help last
export const SECTIONS: Section[] = [
  { key: 'subjects', path: '/subjects', icon: FolderOpen, color: 'var(--sm-tech)', bg: 'var(--sm-tint-sky)', ready: true },
  { key: 'calendar', path: '/calendar', icon: CalendarDays, color: 'var(--sm-lead)', bg: 'var(--sm-tint-lavender)', ready: true },
  { key: 'groups', path: '/groups', icon: Users, color: 'var(--sm-creative)', bg: 'var(--sm-tint-peach)', ready: true },
  { key: 'grades', path: '/grades', icon: FilePenLine, color: 'var(--sm-exec)', bg: 'var(--sm-tint-mint)', ready: true },
  { key: 'map', path: '/map', icon: MapIcon, color: 'var(--sm-lead)', bg: 'var(--sm-tint-lavender)', ready: true },
  { key: 'chats', path: '/chats', icon: MessagesSquare, color: 'var(--sm-tech)', bg: 'var(--sm-tint-sky)', ready: true },
  { key: 'rooms', path: '/study-rooms', icon: BookOpen, color: 'var(--sm-lead)', bg: 'var(--sm-tint-lavender)', ready: true },
  { key: 'missions', path: '/missions', icon: Target, color: 'var(--sm-lemon-ink)', bg: 'var(--sm-tint-lemon)', ready: true },
  { key: 'store', path: '/store', icon: ShoppingBag, color: 'var(--sm-violet-ink)', bg: 'var(--sm-tint-lavender)', ready: true },
  { key: 'help', path: '/help', icon: LifeBuoy, color: 'var(--sm-exec)', bg: 'var(--sm-tint-mint)', ready: true },
];

export const ACCOUNT: Section[] = [
  { key: 'profile', path: '/profile', icon: User },
  { key: 'studentInformation', path: '/student-information', icon: GraduationCap },
  { key: 'notifications', path: '/notifications', icon: Bell },
  { key: 'changePassword', path: '/change-password', icon: KeyRound },
];
