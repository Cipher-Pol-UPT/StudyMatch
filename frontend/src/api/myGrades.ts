import type { MyEditionGradesData, MyRecordData } from '../types/myGrades';
import { request } from './client';

// your grades in every edition, newest year first (#424)
export const getMyGrades = () => request<MyEditionGradesData[]>('GET', '/students/me/grades');
// one edition's; one you were never in is NOT_FOUND
export const getMySubjectGrades = (editionId: number) => request<MyEditionGradesData>('GET', `/students/me/subjects/${editionId}/grades`);
// your average grade, category levels and academic history
export const getMyRecord = () => request<MyRecordData>('GET', '/students/me/record');
