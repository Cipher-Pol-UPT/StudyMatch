import type { ReactNode } from 'react';
import { createRoutesFromElements, matchRoutes } from 'react-router-dom';
import { ADMIN_SECTIONS } from './pages/admin/sections';
import { STAFF_SECTIONS } from './pages/staff/sections';
import { ACCOUNT, SECTIONS } from './pages/student/sections';
import { TEACHER_SECTIONS } from './pages/teacher/sections';

export const chatPaths = {
  direct: '/chats/direct/:number',
  group: '/chats/group/:chatId',
  open: '/chats/open/:openChatId',
  blocked: '/chats/blocked',
};

export const subjectEditionPath = '/subject-editions/:editionId';
export const subjectEditionPages = {
  students: 'students',
  student: 'students/:number',
  assignments: 'assignments',
  groups: 'assignments/:assignmentId/groups',
  sessions: 'assignments/:assignmentId/sessions',
  grades: 'grades',
};

// Workspace pages that don't have their own menu entry.
export const detailPaths = {
  achievements: '/achievements',
  classmate: '/classmates/:number',
  student: '/students/:number',
  subject: '/subjects/:editionId',
  ticket: '/help/:ticketId',
  helpdeskTicket: '/helpdesk/:ticketId',
};

const workspaceRoutes = [...new Set([
  '/',
  ...[...ADMIN_SECTIONS, ...STAFF_SECTIONS, ...SECTIONS, ...ACCOUNT, ...TEACHER_SECTIONS].map(section => section.path),
  ...Object.values(detailPaths),
  ...Object.values(chatPaths),
  subjectEditionPath,
  ...Object.values(subjectEditionPages).map(page => `${subjectEditionPath}/${page}`),
])].map(path => ({ path }));

// Keep valid deep links at their address while the user signs in or completes onboarding.
export function isWorkspacePath(pathname: string): boolean {
  return matchRoutes(workspaceRoutes, pathname) !== null;
}

export const pageBreadcrumbsHandle = { hasPageBreadcrumbs: true };

export function workspaceRouteContext(routes: ReactNode, pathname: string) {
  const matches = matchRoutes(createRoutesFromElements(routes), pathname);
  return {
    notFound: matches?.at(-1)?.route.path === '*',
    hasPageBreadcrumbs: matches?.some(({ route }) => route.handle === pageBreadcrumbsHandle) ?? false,
  };
}
