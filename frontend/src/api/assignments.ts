import type { AssignmentData, AssignmentRequest } from '../types/assignments';
import { request } from './client';

export const createAssignment = (editionId: number, assignment: AssignmentRequest) =>
  request<AssignmentData>('POST', `/subject-editions/${editionId}/assignments`, assignment);

// with its group sizes and separations, for the edit groups warnings (#62) and the edit form
export const getAssignment = (editionId: number, assignmentId: number) =>
  request<AssignmentData>('GET', `/subject-editions/${editionId}/assignments/${assignmentId}`);

// both are ASSIGNMENT_IN_USE once it has grades, groups or evaluation sessions
export const updateAssignment = (editionId: number, assignmentId: number, assignment: AssignmentRequest) =>
  request<AssignmentData>('PUT', `/subject-editions/${editionId}/assignments/${assignmentId}`, assignment);

export const deleteAssignment = (editionId: number, assignmentId: number) =>
  request<void>('DELETE', `/subject-editions/${editionId}/assignments/${assignmentId}`);
