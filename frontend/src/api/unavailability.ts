import type { UnavailableSlotData } from '../types/unavailability';
import { request } from './client';

// your slots this academic year; empty means available all week (#342)
export const getMyUnavailability = () => request<UnavailableSlotData[]>('GET', '/teachers/me/unavailability');
// replaces them all, an empty list clears them
export const saveMyUnavailability = (slots: UnavailableSlotData[]) =>
  request<UnavailableSlotData[]>('PUT', '/teachers/me/unavailability', { slots });
