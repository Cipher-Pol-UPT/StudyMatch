import type { AssignmentSessionsData, EvaluationSessionData, LessonOverlapData, SessionRequest } from '../types/sessions';
import { request } from './client';

const sessionsOf = (editionId: number, assignmentId: number) => `/subject-editions/${editionId}/assignments/${assignmentId}/sessions`;

// schedule evaluation sessions (#353): the sessions by time and who still has none
export const getSessions = (editionId: number, assignmentId: number) =>
  request<AssignmentSessionsData>('GET', sessionsOf(editionId, assignmentId));
// the lessons the sessions would overlap, nothing is saved
export const checkSessions = (editionId: number, assignmentId: number, session: SessionRequest) =>
  request<LessonOverlapData[]>('POST', `${sessionsOf(editionId, assignmentId)}/check`, session);
// one session per room at the same time
export const createSessions = (editionId: number, assignmentId: number, session: SessionRequest) =>
  request<EvaluationSessionData[]>('POST', sessionsOf(editionId, assignmentId), session);
// to another session, or a first one for a student without; answers every session again
export const moveToSession = (editionId: number, assignmentId: number, studentNumber: number, sessionId: number) =>
  request<AssignmentSessionsData>('PUT', `${sessionsOf(editionId, assignmentId)}/students/${studentNumber}`, { sessionId });
