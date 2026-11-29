// a week of published lessons (#359); a room's has no teacher and also its evaluation sessions, never the students
export interface TimetableLessonData {
  lessonId: number; subjectEditionId: number; subjectCode: string; subject: string; classSection: string;
  teacherNumber: number | null; teacher: string | null; roomId: number | null; room: string | null; startsAt: string; endsAt: string;
}
export interface TimetableEvaluationData {
  sessionId: number; assignmentId: number; assignment: string; subjectEditionId: number; subjectCode: string; subject: string;
  startsAt: string; endsAt: string;
}
export interface TimetableData { weekStart: string; lessons: TimetableLessonData[]; evaluationSessions: TimetableEvaluationData[] }

export interface TeacherSummaryData { number: number; name: string; institutionalEmail: string }
