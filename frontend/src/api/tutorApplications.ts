import type { TutorBadgeData } from '../types/studentProfile';
import type { TutorApplicationData } from '../types/studyRooms';
import { request } from './client';

export type DecidedStatus = 'APPROVED' | 'REJECTED';

// an application for a subject as its teacher sees it. decidedAt, decidedBy (the teacher's name) and rejectionReason
// are null while it's pending (#659). finalGrade and position are null when a grade correction took the pass away
export interface SubjectTutorApplicationData {
  applicationId: number;
  studentNumber: number;
  studentName: string;
  finalGrade: number | null;
  position: number | null;
  motivation: string;
  previousRatings: TutorBadgeData[];
  submittedAt: string;
  status: 'PENDING' | DecidedStatus;
  decidedAt: string | null;
  decidedBy: string | null;
  rejectionReason: string | null;
}

// pending oldest first, decided the newest decision first
export const getTutorApplications = (subjectId: number, status: 'PENDING' | DecidedStatus = 'PENDING') =>
  request<SubjectTutorApplicationData[]>('GET', `/tutor-applications/?subjectId=${subjectId}&status=${status}`);

export const approveTutorApplication = (id: number) =>
  request<TutorApplicationData>('POST', `/tutor-applications/${id}/approve`);

export const rejectTutorApplication = (id: number, reason: string) =>
  request<TutorApplicationData>('POST', `/tutor-applications/${id}/reject`, reason ? { reason } : undefined);
