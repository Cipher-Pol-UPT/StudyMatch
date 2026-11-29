import { request } from './client';

export interface PendingTutorRating {
  roomId: number;
  subjectName: string;
  tutorName: string;
  endsAt: string;
  closesAt: string;
}

export const getPendingTutorRatings = () => request<PendingTutorRating[]>('GET', '/ratings/pending');

export const rateTutor = (roomId: number, stars: number, comment: string | null) =>
  request<unknown>('POST', `/study-rooms/${roomId}/rating`, { stars, comment });
