import type { MoveDecisionRequest, MoveOptionData, MoveRequestData, ScheduleData, ScheduleGenerationData, ScheduleProblemData } from '../types/schedules';
import type { ScheduleStatus } from '../types/enums';
import { request } from './client';

const base = (startYear: number, semester: number) => `/academic-years/${startYear}/semesters/${semester}/schedule`;

// what's missing before Generate can start, empty when nothing is
export const getScheduleCheck = (startYear: number, semester: number) =>
  request<ScheduleProblemData[]>('GET', `${base(startYear, semester)}/check`);
// starts the solver in the background; without seconds the server's default limit
export const generateSchedule = (startYear: number, semester: number, seconds?: number) =>
  request<ScheduleGenerationData>('POST', `${base(startYear, semester)}/generations${seconds ? `?seconds=${seconds}` : ''}`);
export const getGeneration = (startYear: number, semester: number, id: string) =>
  request<ScheduleGenerationData>('GET', `${base(startYear, semester)}/generations/${id}`);
// the semester's latest run, so a run keeps going after leaving the page; NOT_FOUND when there's none
export const getLatestGeneration = (startYear: number, semester: number) =>
  request<ScheduleGenerationData>('GET', `${base(startYear, semester)}/generations/latest`);
export const getSchedule = (startYear: number, semester: number, status: ScheduleStatus) =>
  request<ScheduleData>('GET', `${base(startYear, semester)}?status=${status}`);
// the draft replaces the published timetable, its upcoming lessons are made again (#347)
export const publishSchedule = (startYear: number, semester: number) =>
  request<void>('POST', `${base(startYear, semester)}/publish`);

// move a class (#349): the open requests, oldest first
export const getMoveRequests = (startYear: number, semester: number) =>
  request<MoveRequestData[]>('GET', `${base(startYear, semester)}/move-requests`);
// up to three places, the lowest penalty first; empty when nothing fits
export const getMoveOptions = (startYear: number, semester: number, id: number) =>
  request<MoveOptionData[]>('GET', `${base(startYear, semester)}/move-requests/${id}/options`);
export const acceptMoveRequest = (startYear: number, semester: number, id: number, decision: MoveDecisionRequest) =>
  request<MoveRequestData>('POST', `${base(startYear, semester)}/move-requests/${id}/accept`, decision);
export const rejectMoveRequest = (startYear: number, semester: number, id: number) =>
  request<MoveRequestData>('POST', `${base(startYear, semester)}/move-requests/${id}/reject`);
