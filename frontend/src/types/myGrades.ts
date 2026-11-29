import type { AssignmentType } from './enums';
import type { CategoryLevelData, EnrolmentRecordData } from './studentDirectory';

// one assignment of an edition with your grade, null until it's graded; weight in percent (#424)
export interface MyGradeData { id: number; name: string; type: AssignmentType; date: string; weight: number; grade: number | null }

// an edition's grades; weightsComplete false means no final grade yet, like the teacher's grade sheet
export interface MyEditionGradesData { subject: EnrolmentRecordData; assignments: MyGradeData[]; weightsComplete: boolean }

// student information: averageGrade null and the lists empty until something is finished
export interface MyRecordData { averageGrade: number | null; categoryLevels: CategoryLevelData[]; history: EnrolmentRecordData[] }
