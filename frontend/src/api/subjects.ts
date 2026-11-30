import type { SubjectEditionData } from '../types/studentDirectory';
import type { CurrentEditionData, SubjectData, SubjectRequest, UpdateSubjectRequest } from '../types/subjects';
import { request } from './client';

export const getSubjects = () => request<SubjectData[]>('GET', '/subjects/');

export const getSubject = (id: number) => request<SubjectData>('GET', `/subjects/${id}`);

export const registerSubject = (subject: SubjectRequest) => request<SubjectEditionData>('POST', '/subjects/', subject);

// a subject's code is already taken, so Staff can add this year's edition of the existing subject instead
export const registerEdition = (subjectId: number, edition: SubjectRequest['edition']) =>
  request<SubjectEditionData>('POST', `/subjects/${subjectId}/editions`, edition);

// edit subject (#26): this year's edition with its teachers, NOT_FOUND when the subject has none
export const getCurrentEdition = (subjectId: number) =>
  request<CurrentEditionData>('GET', `/subjects/${subjectId}/editions/current`);

// teacher of a class section (#341): one of the edition's teachers, answers with the edition
export const assignSectionTeacher = (editionId: number, classSection: string, teacherNumber: number) =>
  request<CurrentEditionData>('PUT', `/subject-editions/${editionId}/class-sections/${encodeURIComponent(classSection)}/teacher`, { teacherNumber });

export const updateSubject = (id: number, subject: UpdateSubjectRequest) => request<SubjectData>('PUT', `/subjects/${id}`, subject);
