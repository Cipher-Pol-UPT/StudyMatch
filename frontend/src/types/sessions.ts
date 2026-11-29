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

// generate presentations (#355): the periods are cut into slots of minutes, one group each; times as HH:mm
export interface PresentationPeriod { date: string; start: string; end: string }
export interface PresentationPlanRequest { periods: PresentationPeriod[]; roomId: number; minutes: number }
// one group's slot in the preview, nothing saved yet
export interface PresentationSlotData { groupId: number; groupNumber: number; startsAt: string; endsAt: string; students: SessionStudentData[] }
// leftOver: the group numbers that didn't fit, skipped: the slots something else in the room took
export interface PresentationPlanData { slots: PresentationSlotData[]; leftOver: number[]; skipped: number }
// the preview as the teacher left it
export interface PresentationsRequest { roomId: number; slots: { groupId: number; date: string; start: string; end: string }[] }

// GR14 warning: a student's lesson at the session's time, one row per lesson
export interface LessonOverlapData { number: number; name: string; subject: string; classSection: string; startsAt: string; endsAt: string }
