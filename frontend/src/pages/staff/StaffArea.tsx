import { Route } from 'react-router-dom';
import { MapPage } from '../map/MapPage';
import { RoleLayout } from '../../components/layout/RoleLayout';
import type { CurrentUser } from '../../types/currentUser';
import { detailPaths, pageBreadcrumbsHandle } from '../../workspacePaths';
import { HelpdeskPage } from '../help/HelpdeskPage';
import { HelpdeskTicketPage } from '../help/HelpdeskTicketPage';
import { MyTicketsPage } from '../help/MyTicketsPage';
import { TicketPage } from '../help/TicketPage';
import { RegisterStudentPage } from '../registration/RegisterStudentPage';
import { STAFF_SECTIONS } from './sections';
import { StaffAcademicYearPage } from './StaffAcademicYearPage';
import { StaffAnalyticsPage } from './StaffAnalyticsPage';
import { StaffAttendancePage } from './StaffAttendancePage';
import { StaffCategoriesPage } from './StaffCategoriesPage';
import { StaffDegreesPage } from './StaffDegreesPage';
import { StaffEnrolmentsPage } from './StaffEnrolmentsPage';
import { StaffRoomsPage } from './StaffRoomsPage';
import { StaffSchedulePage } from './StaffSchedulePage';
import { StaffStudentsPage } from './StaffStudentsPage';
import { StaffStudentDetailsPage } from './StaffStudentDetailsPage';
import { StaffTimetablesPage } from './StaffTimetablesPage';
import { StaffSubjectsPage } from './StaffSubjectsPage';

interface StaffAreaProps {
  currentUser: CurrentUser;
  onLoggedOut: () => void;
}

export function StaffArea({ currentUser, onLoggedOut }: StaffAreaProps) {
  return (
    <RoleLayout currentUser={currentUser} sections={STAFF_SECTIONS} onLoggedOut={onLoggedOut}>
      <Route path="/students" element={<StaffStudentsPage />} />
      <Route path="/students/register" element={<RegisterStudentPage />} />
      <Route path={detailPaths.student} handle={pageBreadcrumbsHandle} element={<StaffStudentDetailsPage />} />
      <Route path="/enrolments" element={<StaffEnrolmentsPage />} />
      <Route path="/attendance" element={<StaffAttendancePage />} />
      <Route path="/degrees" element={<StaffDegreesPage />} />
      <Route path="/categories" element={<StaffCategoriesPage />} />
      <Route path="/academic-year" element={<StaffAcademicYearPage />} />
      <Route path="/rooms" element={<StaffRoomsPage />} />
      <Route path="/schedule" element={<StaffSchedulePage />} />
      <Route path="/map" element={<MapPage />} />
      <Route path="/timetables" element={<StaffTimetablesPage />} />
      <Route path="/subjects" element={<StaffSubjectsPage />} />
      <Route path="/analytics" element={<StaffAnalyticsPage />} />
      <Route path="/helpdesk" element={<HelpdeskPage role="STAFF" />} />
      <Route path={detailPaths.helpdeskTicket} element={<HelpdeskTicketPage me={currentUser.number} myName={currentUser.name} />} />
      <Route path="/help" element={<MyTicketsPage />} />
      <Route path={detailPaths.ticket} element={<TicketPage me={currentUser.number} myName={currentUser.name} />} />
    </RoleLayout>
  );
}
