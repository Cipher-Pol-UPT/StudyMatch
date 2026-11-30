import type { NotificationCategory, NotificationLevel } from '../types/enums';
import type { PreferencesData } from '../types/preferences';
import { request } from './client';

// what you're notified of (#458), one call per preference so two changes at once don't overwrite each other
export const getPreferences = () => request<PreferencesData>('GET', '/users/me/preferences');
export const setCategory = (category: NotificationCategory, on: boolean) =>
  request<void>('PUT', `/users/me/preferences/notifications/${category}`, { on });
export const setChatLevel = (level: NotificationLevel) =>
  request<void>('PUT', '/users/me/preferences/chat-level', { level });
export const setStudyRoomSuggestions = (on: boolean) =>
  request<void>('PUT', '/users/me/preferences/study-room-suggestions', { on });
