import type { TutorBadgeData } from '../types/studentProfile';
import type { TutorApplicationData } from '../types/studyRooms';
import { request } from './client';

export interface PendingTutorApplicationData {
  applicationId: number;
  studentNumber: number;
  studentName: string;
  finalGrade: number;
  position: number;
  motivation: string;
  previousRatings: TutorBadgeData[];
  submittedAt: string;
}

export const getPendingTutorApplications = (subjectId: number) =>
  request<PendingTutorApplicationData[]>('GET', `/tutor-applications/?subjectId=${subjectId}`);

export const approveTutorApplication = (id: number) =>
  request<TutorApplicationData>('POST', `/tutor-applications/${id}/approve`);

export const rejectTutorApplication = (id: number, reason: string) =>
  request<TutorApplicationData>('POST', `/tutor-applications/${id}/reject`, reason ? { reason } : undefined);
