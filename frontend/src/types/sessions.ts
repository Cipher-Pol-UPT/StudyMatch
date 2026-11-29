export interface SessionStudentData { number: number; name: string; classSection: string }

// one evaluation session (#353); times are local date-times, started means it can't be changed any more
export interface EvaluationSessionData {
  id: number; startsAt: string; endsAt: string; roomId: number; room: string; capacity: number; started: boolean; students: SessionStudentData[];
}

// withoutSession is empty once every student has one (GR14)
export interface AssignmentSessionsData { sessions: EvaluationSessionData[]; withoutSession: SessionStudentData[] }

// every class, group and number given together, split across the rooms in student number order; times as HH:mm
export interface SessionRequest {
  date: string; start: string; end: string; roomIds: number[]; classSections: string[]; groupIds: number[]; studentNumbers: number[];
}

// GR14 warning: a student's lesson at the session's time, one row per lesson
export interface LessonOverlapData { number: number; name: string; subject: string; classSection: string; startsAt: string; endsAt: string }
