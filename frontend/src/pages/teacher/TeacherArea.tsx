import { Route, useLocation } from 'react-router-dom';
import { MapPage } from '../map/MapPage';
import { MyTicketsPage } from '../help/MyTicketsPage';
import { TicketPage } from '../help/TicketPage';
import { RoleLayout } from '../../components/layout/RoleLayout';
import { ChatsPage } from '../chats/ChatsPage';
import type { CurrentUser } from '../../types/currentUser';
import { chatPaths, detailPaths, pageBreadcrumbsHandle, subjectEditionPages, subjectEditionPath } from '../../workspacePaths';
import { TEACHER_SECTIONS } from './sections';
import { TeacherSubjectsPage } from './TeacherSubjectsPage';
import { TeacherSubjectLayout } from './TeacherSubjectLayout';
import { TeacherStudentsPage } from './TeacherStudentsPage';
import { TeacherStudentProfilePage } from './TeacherStudentProfilePage';
import { TeacherAssignmentsPage } from './TeacherAssignmentsPage';
import { TeacherGradesPage } from './TeacherGradesPage';
import { TeacherGroupsPage } from './TeacherGroupsPage';
import { TeacherSessionsPage } from './TeacherSessionsPage';
import { TeacherTutorApplicationsPage } from './TeacherTutorApplicationsPage';
import { SUBJECT_TABS } from './subjectTabs';
import { AvailabilityPage } from './availability/AvailabilityPage';
import { CalendarPage } from '../calendar/CalendarPage';

interface TeacherAreaProps {
  currentUser: CurrentUser;
  onLoggedOut: () => void;
}

export function TeacherArea({ currentUser, onLoggedOut }: TeacherAreaProps) {
  const { pathname } = useLocation();
  // inside a subject, the menu keeps the item of the tab that's open
  const tab = SUBJECT_TABS.find(item => new RegExp(`^/subject-editions/[^/]+/${item}`).test(pathname));
  return (
    <RoleLayout currentUser={currentUser} sections={TEACHER_SECTIONS} onLoggedOut={onLoggedOut} activePath={tab ? `/${tab}` : pathname}>
      <Route path="/chats" element={<ChatsPage me={currentUser.number} />} />
      <Route path={chatPaths.direct} element={<ChatsPage me={currentUser.number} />} />
      <Route path={chatPaths.group} element={<ChatsPage me={currentUser.number} />} />
      <Route path={chatPaths.open} element={<ChatsPage me={currentUser.number} />} />
      <Route path={chatPaths.blocked} element={<ChatsPage me={currentUser.number} view="blocked" />} />
      <Route path="/map" element={<MapPage nextClass />} />
      <Route path="/availability" element={<AvailabilityPage />} />
      <Route path="/calendar" element={<CalendarPage role="TEACHER" />} />
      <Route path="/tutor-applications" element={<TeacherTutorApplicationsPage />} />
      <Route path="/help" element={<MyTicketsPage />} />
      <Route path={detailPaths.ticket} element={<TicketPage me={currentUser.number} myName={currentUser.name} />} />
      {SUBJECT_TABS.map(item => <Route key={item} path={`/${item}`} element={<TeacherSubjectsPage tab={item} />} />)}
      <Route path={subjectEditionPath} handle={pageBreadcrumbsHandle} element={<TeacherSubjectLayout />}>
        <Route path={subjectEditionPages.students} element={<TeacherStudentsPage />} />
        <Route path={subjectEditionPages.student} element={<TeacherStudentProfilePage />} />
        <Route path={subjectEditionPages.assignments} element={<TeacherAssignmentsPage />} />
        <Route path={subjectEditionPages.groups} element={<TeacherGroupsPage />} />
        <Route path={subjectEditionPages.sessions} element={<TeacherSessionsPage />} />
        <Route path={subjectEditionPages.grades} element={<TeacherGradesPage />} />
      </Route>
    </RoleLayout>
  );
}
