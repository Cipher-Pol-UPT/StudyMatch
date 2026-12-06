import type { ClassInSlotData, UnavailableSlotData } from '../types/unavailability';
import { request } from './client';

// your slots this academic year; empty means available all week (#342)
export const getMyUnavailability = () => request<UnavailableSlotData[]>('GET', '/teachers/me/unavailability');
// replaces them all, an empty list clears them
export const saveMyUnavailability = (slots: UnavailableSlotData[]) =>
  request<UnavailableSlotData[]>('PUT', '/teachers/me/unavailability', { slots });
// the published classes the newly marked slots fall on; saving opens a move request for each (#349). Saves nothing
export const checkMyUnavailability = (slots: UnavailableSlotData[]) =>
  request<ClassInSlotData[]>('POST', '/teachers/me/unavailability/check', { slots });
