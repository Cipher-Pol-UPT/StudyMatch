import type { GroupStatus, Language } from './enums';

export interface GroupMemberData { number: number; name: string; classSection: string }

// one generated group; sharedLanguages empty means its members have no language in common (GR4)
export interface GroupPreviewData { number: number; size: number; sharedLanguages: Language[]; members: GroupMemberData[] }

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
}

// until a regeneration is confirmed, an assignment has both
export interface AssignmentGroupsData { draft: GroupData[]; published: GroupData[] }

// every group after the edit: one left out is removed, id null is a new one
export interface EditedGroupRequest { id: number | null; members: number[] }

export type { GroupStatus };
