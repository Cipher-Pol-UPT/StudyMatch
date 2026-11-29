import type { ErrorCode, ErrorParams } from '../api/errors';
import type { GenerationStatus, ScheduleStatus } from './enums';

// something to fix before Generate can start (#345)
export interface ScheduleProblemData { code: ErrorCode; params: ErrorParams }

// a run of the solver; nextSeconds is the doubled limit to try again with, null at the maximum
export interface ScheduleGenerationData {
  id: string; startYear: number; semester: number; status: GenerationStatus; seconds: number;
  startedAt: string; finishedAt: string | null; error: ErrorCode | null; nextSeconds: number | null;
}

export interface StudentSetData { degreeId: number; degree: string; curricularYear: number; classSection: string }
export type WeekDay = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY';
export interface ScheduleEntryData {
  subjectEditionId: number; subject: string; classSection: string; session: number; teacherNumber: number | null; teacher: string | null;
  studentSets: StudentSetData[]; roomId: number; room: string; day: WeekDay; start: string; end: string;
}
// gaps is the timetable's penalty
export interface ScheduleData {
  id: number; startYear: number; semester: number; status: ScheduleStatus; days: number; gaps: number; seconds: number;
  generatedAt: string; entries: ScheduleEntryData[];
}

// a class a teacher can no longer give at its published time (#349), with the day and start it had then
export type MoveRequestStatus = 'OPEN' | 'ACCEPTED' | 'REJECTED' | 'OUTDATED';
export interface MoveRequestData {
  id: number; subjectEditionId: number; subjectCode: string; subject: string; classSection: string; session: number;
  teacherNumber: number; teacher: string; day: WeekDay; start: string; status: MoveRequestStatus; createdAt: string;
}
// one place the session can move to, penalty is the timetable's with it there: lower is better
export interface MoveOptionData { day: WeekDay; start: string; end: string; roomId: number; room: string; penalty: number }
// the option Staff picked, as the options listed it
export interface MoveDecisionRequest { day: WeekDay; start: string; roomId: number }
