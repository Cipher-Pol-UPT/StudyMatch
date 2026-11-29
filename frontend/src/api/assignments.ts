import type { AssignmentData, AssignmentRequest } from '../types/assignments';
import { request } from './client';

export const createAssignment = (editionId: number, assignment: AssignmentRequest) =>
  request<AssignmentData>('POST', `/subject-editions/${editionId}/assignments`, assignment);

// with its group sizes and separations, for the edit groups warnings (#62)
export const getAssignment = (editionId: number, assignmentId: number) =>
  request<AssignmentData>('GET', `/subject-editions/${editionId}/assignments/${assignmentId}`);
