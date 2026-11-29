import type { DegreeRequest, RenameDegreeRequest } from '../types/degrees';
import type { DegreeData } from '../types/studentDirectory';
import { request } from './client';

export const getDegrees = () => request<DegreeData[]>('GET', '/degrees/');

export const registerDegree = (degree: DegreeRequest) => request<DegreeData>('POST', '/degrees/', degree);

// its students and study plan stay linked, only the name changes
export const renameDegree = (id: number, degree: RenameDegreeRequest) => request<DegreeData>('PUT', `/degrees/${id}`, degree);
