import type { NotificationCategory, NotificationLevel } from './enums';

// GET /users/me/preferences (#458): only the categories the role gets, suggestions null for a teacher
export interface PreferencesData {
  categories: { category: NotificationCategory; on: boolean }[];
  chatLevel: NotificationLevel;
  studyRoomSuggestions: boolean | null;
}

// GET /chats/{id}/notification-level: the chat's own level, or the chat level it follows
export interface ChatLevelData {
  level: NotificationLevel;
  followsDefault: boolean;
  defaultLevel: NotificationLevel;
}
