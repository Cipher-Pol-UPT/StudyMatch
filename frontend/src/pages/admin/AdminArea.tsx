import { Route } from 'react-router-dom';
import { RoleLayout } from '../../components/layout/RoleLayout';
import type { CurrentUser } from '../../types/currentUser';
import { detailPaths } from '../../workspacePaths';
import { AccountsPage } from '../accounts/AccountsPage';
import { CreateAccountPage } from '../accounts/CreateAccountPage';
import { HelpdeskPage } from '../help/HelpdeskPage';
import { HelpdeskTicketPage } from '../help/HelpdeskTicketPage';
import { ADMIN_SECTIONS } from './sections';

interface AdminAreaProps {
  currentUser: CurrentUser;
  onLoggedOut: () => void;
}

export function AdminArea({ currentUser, onLoggedOut }: AdminAreaProps) {
  const domain = currentUser.institutionalEmail.slice(currentUser.institutionalEmail.indexOf('@') + 1);
  return (
    <RoleLayout currentUser={currentUser} sections={ADMIN_SECTIONS} onLoggedOut={onLoggedOut}>
      <Route path="/accounts/new" element={<CreateAccountPage domain={domain} />} />
      <Route path="/accounts" element={<AccountsPage />} />
      <Route path="/helpdesk" element={<HelpdeskPage role="ADMIN" />} />
      <Route path={detailPaths.helpdeskTicket} element={<HelpdeskTicketPage me={currentUser.number} myName={currentUser.name} />} />
    </RoleLayout>
  );
}
