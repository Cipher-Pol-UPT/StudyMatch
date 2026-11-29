import type { ExportFormat } from '../types/enums';
import type { AssignmentGroupsData, EditedGroupRequest, GroupData, GroupGenerationData, GroupImportData, GroupPreviewData, GroupStatus, MyGroupData } from '../types/groups';
import { download, request, upload } from './client';

// only the published ones, latest assignment first
export const getMyGroups = () => request<MyGroupData[]>('GET', '/students/me/groups');

const groupsOf = (editionId: number, assignmentId: number) => `/subject-editions/${editionId}/assignments/${assignmentId}/groups`;

// replacePublished: the teacher was warned that the published groups go once the new ones are confirmed
export const getGroupGeneration = (editionId: number, assignmentId: number) =>
  request<GroupGenerationData>('GET', `${groupsOf(editionId, assignmentId)}/generation`);
export const generateGroups = (editionId: number, assignmentId: number, replacePublished = false) =>
  request<GroupPreviewData[]>('POST', `${groupsOf(editionId, assignmentId)}${replacePublished ? '?replacePublished=true' : ''}`);
export const publishGroups = (editionId: number, assignmentId: number) =>
  request<void>('POST', `${groupsOf(editionId, assignmentId)}/publish`);
export const discardGroups = (editionId: number, assignmentId: number) =>
  request<void>('DELETE', `${groupsOf(editionId, assignmentId)}/draft`);

// the saved groups with their ids, and saving them edited (#62); answers every group after the edit
export const getGroups = (editionId: number, assignmentId: number) =>
  request<AssignmentGroupsData>('GET', groupsOf(editionId, assignmentId));
export const editGroups = (editionId: number, assignmentId: number, status: GroupStatus, groups: EditedGroupRequest[]) =>
  request<GroupData[]>('PUT', `${groupsOf(editionId, assignmentId)}/${status === 'DRAFT' ? 'draft' : 'published'}`, { groups });

// import groups (#73): the preview is saved as drafts, so confirming and cancelling are publishGroups and discardGroups
export const downloadGroupsTemplate = () => download('/subject-editions/groups/import/template');
export function importGroups(editionId: number, assignmentId: number, file: File, replacePublished = false): Promise<GroupImportData> {
  const form = new FormData();
  form.append('file', file);
  return upload<GroupImportData>(`${groupsOf(editionId, assignmentId)}/import${replacePublished ? '?replacePublished=true' : ''}`, form);
}

// export groups (#74): only the published ones; the language only changes the PDF's headings
export const exportGroups = (editionId: number, assignmentId: number, format: ExportFormat, language: string) =>
  download(`${groupsOf(editionId, assignmentId)}/export?format=${format}&language=${language}`);
