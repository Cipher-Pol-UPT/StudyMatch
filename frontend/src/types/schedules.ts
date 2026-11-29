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
