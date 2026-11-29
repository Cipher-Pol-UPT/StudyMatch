import { BarChart3, BookOpen, CalendarCog, CalendarDays, CalendarRange, ClipboardList, DoorOpen, GraduationCap, Inbox, Layers, LifeBuoy, ListChecks, Map as MapIcon, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { NavigationSection } from '../../types/navigation';

export const STAFF_SECTIONS: NavigationSection[] = [
  { key: 'students', path: '/students', icon: Users, ready: true },
  { key: 'registerStudent', path: '/students/register', icon: UserPlus, ready: true },
  { key: 'enrolments', path: '/enrolments', icon: ListChecks, ready: true },
  { key: 'studentClasses', path: '/student-classes', icon: Layers },
  { key: 'statutes', path: '/student-statutes', icon: ShieldCheck },
  { key: 'attendance', path: '/attendance', icon: ClipboardList, ready: true },
  { key: 'subjects', path: '/subjects', icon: BookOpen, ready: true },
  { key: 'degrees', path: '/degrees', icon: GraduationCap, ready: true },
  { key: 'categories', path: '/categories', icon: Layers, ready: true },
  { key: 'rooms', path: '/rooms', icon: DoorOpen, ready: true },
  { key: 'schedule', path: '/schedule', icon: CalendarCog, ready: true },
  { key: 'timetables', path: '/timetables', icon: CalendarRange, ready: true },
  { key: 'map', path: '/map', icon: MapIcon, ready: true },
  { key: 'academicYear', path: '/academic-year', icon: CalendarDays, ready: true },
  { key: 'analytics', path: '/analytics', icon: BarChart3, ready: true },
  { key: 'helpdesk', path: '/helpdesk', icon: Inbox, ready: true },
  { key: 'help', path: '/help', icon: LifeBuoy, ready: true },
];
