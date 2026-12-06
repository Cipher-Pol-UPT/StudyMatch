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

// a rating a tutor got, never with who wrote it (#665)
export interface TutorRating {
  subject: string;
  // tells apart two subjects with the same name
  subjectId: number;
  stars: number;
  comment: string | null;
  ratedAt: string;
}

// a tutor's ratings in every subject they tutor, newest first
export const getTutorRatings = (number: string | number) => request<TutorRating[]>('GET', `/students/${number}/ratings`);
