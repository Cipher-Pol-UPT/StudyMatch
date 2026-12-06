import type { PageData } from '../types/studentDirectory';
import type { TutorBadgeData } from '../types/studentProfile';
import type { TutorApplicationData } from '../types/studyRooms';
import { request } from './client';

export type DecidedStatus = 'APPROVED' | 'REJECTED';

// an application for a subject as its teacher sees it. decidedAt, decidedBy (the teacher's name) and rejectionReason
// are null while it's pending (#659). finalGrade, position and editionSize (how many were ranked, #700) are null when a
// grade correction took the pass away
export interface SubjectTutorApplicationData {
  applicationId: number;
  subjectId: number;
  studentNumber: number;
  studentName: string;
  finalGrade: number | null;
  position: number | null;
  editionSize: number | null;
  motivation: string;
  previousRatings: TutorBadgeData[];
  submittedAt: string;
  status: 'PENDING' | DecidedStatus;
  decidedAt: string | null;
  decidedBy: string | null;
  rejectionReason: string | null;
}

// a subject's pending ones, oldest first
export const getTutorApplications = (subjectId: number) =>
  request<SubjectTutorApplicationData[]>('GET', `/tutor-applications/?subjectId=${subjectId}`);

// approved and rejected, 20 a page, the newest decision first: one subject, or without it every one you teach this
// year (#666)
export const getDecidedTutorApplications = (page: number, subjectId?: number) =>
  request<PageData<SubjectTutorApplicationData>>('GET',
    `/tutor-applications/decided?page=${page}${subjectId === undefined ? '' : `&subjectId=${subjectId}`}`);

export const approveTutorApplication = (id: number) =>
  request<TutorApplicationData>('POST', `/tutor-applications/${id}/approve`);

export const rejectTutorApplication = (id: number, reason: string) =>
  request<TutorApplicationData>('POST', `/tutor-applications/${id}/reject`, reason ? { reason } : undefined);
