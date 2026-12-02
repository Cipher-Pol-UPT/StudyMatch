import type { GroupStatus, Language } from './enums';

export interface GroupMemberData { number: number; name: string; classSection: string }

// why a group looks the way it does, for the group as a whole (#539): the lowest and highest level (average grade, 0 to
// 20) and attendance (%), and how many members have each personality flag the matching weighs. Each is null with fewer
// than two members who have it, so none comes from a single student
export interface GroupRangeData { lowest: number; highest: number }
export interface GroupPersonalityData {
  lowAgreeableness: number; lowEmotionalStability: number; lowConscientiousness: number; highConscientiousness: number; extraverts: number;
}
export interface GroupSummaryData { level: GroupRangeData | null; attendance: GroupRangeData | null; personality: GroupPersonalityData | null }

// one generated group; sharedLanguages empty means its members have no language in common (GR4)
export interface GroupPreviewData {
  number: number; size: number; sharedLanguages: Language[]; members: GroupMemberData[]; summary: GroupSummaryData;
}

// what generating will do: groups is 0 when the class can't be split, searchMillis is how long the algorithm searches
export interface GroupGenerationData { students: number; groups: number; optimalSize: number; searchMillis: number }

// one of your published groups (#16); a blocked member still shows, marked (GR5)
export interface MyGroupMemberData { number: number; name: string; institutionalEmail: string; blocked: boolean }
export interface MyGroupData {
  id: number; number: number; subjectCode: string; subjectName: string; assignmentId: number;
  assignmentName: string; assignmentDate: string; members: MyGroupMemberData[];
}

// a saved member: attendanceApplicable is false with a statute (never its type, GR7), blocked can stay or go (GR5)
export interface SavedGroupMemberData extends GroupMemberData { attendanceApplicable: boolean; blocked: boolean }

// a saved group, with the id editing needs (#62)
export interface GroupData {
  id: number; number: number; status: GroupStatus; size: number; sharedLanguages: Language[]; members: SavedGroupMemberData[];
  summary: GroupSummaryData;
}

// until a regeneration is confirmed, an assignment has both
export interface AssignmentGroupsData { draft: GroupData[]; published: GroupData[] }

// every group after the edit: one left out is removed, id null is a new one
export interface EditedGroupRequest { id: number | null; members: number[] }

// import groups (#73): row is the line in the spreadsheet (the header is line 1). The first three block the whole file,
// the last two only skip the row
export type ImportProblemReason = 'INVALID' | 'UNKNOWN_STUDENT' | 'IN_TWO_GROUPS' | 'NOT_ENROLLED' | 'BLOCKED';
export interface ImportProblemData { row: number; number: number | null; reason: ImportProblemReason }
export interface ImportedGroupData { origin: 'IMPORTED' | 'LEFTOVER'; group: GroupData }

// the preview, already saved as drafts: placed are the leftover students who went into a group that needed members
export interface GroupImportData { imported: number; skipped: ImportProblemData[]; leftover: number; placed: number[]; groups: ImportedGroupData[] }

export type { GroupStatus };
