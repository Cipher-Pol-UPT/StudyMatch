import type { AccountStatus, Role } from './enums';
import type { SubjectEditionData } from './studentDirectory';

export type EmployeeRole = Extract<Role, 'STAFF' | 'TEACHER'>;

// one row of the admin's account list (#28)
export interface AccountSummaryData {
  number: number;
  name: string;
  institutionalEmail: string;
  role: Role;
  accountStatus: AccountStatus;
}

// what blocking would cancel, shown before the admin confirms; currentEditions is only filled for teachers
export interface BlockImpactData {
  account: AccountSummaryData;
  upcomingStudyRooms: number;
  pendingTutorApplications: number;
  currentEditions: SubjectEditionData[];
}

export interface BlockedAccountData {
  account: AccountSummaryData;
  cancelledStudyRooms: number;
  cancelledTutorApplications: number;
}

export interface CreatedAccount {
  number: number;
  name: string;
  institutionalEmail: string;
  type: EmployeeRole;
}
