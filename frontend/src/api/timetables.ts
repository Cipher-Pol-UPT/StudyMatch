import type { TeacherSummaryData, TimetableData } from '../types/timetables';
import { request } from './client';

// week is any day of it, the backend answers from its Monday
const ofWeek = (path: string, week: string) => request<TimetableData>('GET', `/timetables/${path}?week=${week}`);

export const getClassSectionTimetable = (editionId: number, classSection: string, week: string) =>
  ofWeek(`subject-editions/${editionId}/class-sections/${encodeURIComponent(classSection)}`, week);
export const getTeacherTimetable = (teacherNumber: number, week: string) => ofWeek(`teachers/${teacherNumber}`, week);
export const getRoomTimetable = (roomId: number, week: string) => ofWeek(`rooms/${roomId}`, week);

// every teacher, to pick one
export const getTeachers = () => request<TeacherSummaryData[]>('GET', '/teachers/');
