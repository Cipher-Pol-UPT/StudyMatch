import type { RoomType } from './enums';
import type { SubjectEditionData } from './studentDirectory';

// one session of a subject's weekly plan (#339): 60 to 180 minutes in steps of 30, and the room type it needs
export interface WeeklySession { minutes: number; roomType: RoomType }

// a subject in the catalogue, as GET /subjects/ returns it
export interface SubjectData {
  id: number; code: string; name: string; ects: number;
  category: { id: number; name: string };
  degrees: { degreeId: number; degreeName: string; curricularYear: number; semester: number }[];
  weeklySessions: WeeklySession[];
}
export interface DegreePlacementRequest { degreeId: number; curricularYear: number; semester: number }
export interface SubjectRequest {
  code: string; name: string; ects: number;
  // null when no category is chosen, so the backend answers VALIDATION_FAILED under the field instead of NOT_FOUND
  categoryId: number | null;
  degrees: DegreePlacementRequest[];
  edition: { academicYear: number; teacherNumbers: number[]; classSections?: string[] };
  weeklySessions: WeeklySession[];
}
// edit subject (#26): code and category can't change. Leaving teacherNumbers out keeps this year's teachers.
// The weekly plan (#339) replaces the saved one, an empty list clears it
export interface UpdateSubjectRequest { name: string; ects: number; teacherNumbers?: number[]; weeklySessions: WeeklySession[] }

// teacher of a class section (#341): each class of this year's edition with its teacher, null until Staff pick one
export interface SectionTeacherData { classSection: string; teacher: { number: number; name: string } | null }
// the edition as Edit subject loads it, with its classes' teachers
export type CurrentEditionData = SubjectEditionData & { sectionTeachers: SectionTeacherData[] };
