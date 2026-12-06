export const AccountStatus = ["ACTIVE", "BLOCKED"] as const;
export type AccountStatus = typeof AccountStatus[number];

export const Achievement = ["FIRST_STUDYROOM", "DEDICATED_TUTOR", "TOP_RATED", "MENTOR"] as const;
export type Achievement = typeof Achievement[number];

export const AssignmentType = ["PROJECT", "EXAM", "PRACTICAL_EXAM"] as const;
export type AssignmentType = typeof AssignmentType[number];

export const CalendarEventType = ["LESSON", "ASSIGNMENT", "STUDY_ROOM", "EVALUATION_SESSION"] as const;
export type CalendarEventType = typeof CalendarEventType[number];

export const EnrolmentStatus = ["IN_PROGRESS", "PASSED", "FAILED"] as const;
export type EnrolmentStatus = typeof EnrolmentStatus[number];

export const ExportFormat = ["CSV", "PDF"] as const;
export type ExportFormat = typeof ExportFormat[number];

export const GroupStatus = ["DRAFT", "PUBLISHED"] as const;
export type GroupStatus = typeof GroupStatus[number];

export const MoveRequestStatus = ["OPEN", "ACCEPTED", "REJECTED", "OUTDATED"] as const;
export type MoveRequestStatus = typeof MoveRequestStatus[number];

export const Language = ["PORTUGUESE", "ENGLISH", "SPANISH", "FRENCH", "GERMAN", "ITALIAN", "DUTCH", "RUSSIAN", "UKRAINIAN", "ARABIC", "HINDI", "MANDARIN", "JAPANESE", "KOREAN"] as const;
export type Language = typeof Language[number];

// the links a student profile can show (#547)
export const ProfileLink = ["INSTAGRAM", "X", "LINKEDIN", "GITHUB", "DISCORD", "TIKTOK", "YOUTUBE", "TWITCH", "FACEBOOK", "REDDIT", "STEAM", "XBOX", "PLAYSTATION", "WEBSITE", "SPOTIFY"] as const;
export type ProfileLink = typeof ProfileLink[number];

export const StatuteType = ["WORKING_STUDENT", "HIGH_PERFORMANCE_ATHLETE", "STUDENT_ASSOCIATION_LEADER", "STUDENT_PARENT", "SPECIAL_NEEDS"] as const;
export type StatuteType = typeof StatuteType[number];

export const StudyRoomStatus = ["SCHEDULED", "FULL", "CANCELLED", "COMPLETED"] as const;
export type StudyRoomStatus = typeof StudyRoomStatus[number];

export const TutorApplicationStatus = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
export type TutorApplicationStatus = typeof TutorApplicationStatus[number];

export const Role = ["ADMIN", "STAFF", "TEACHER", "STUDENT"] as const;
export type Role = typeof Role[number];

export const ChatEventType = ["MESSAGE_CREATED", "MESSAGE_EDITED", "MESSAGE_DELETED", "MESSAGE_REACTED", "CHAT_UPDATED", "CHAT_EDITED", "CHAT_ADDED", "CHAT_READ", "CHAT_REMOVED", "TYPING", "USER_ONLINE", "USER_OFFLINE"] as const;
export type ChatEventType = typeof ChatEventType[number];

export const NotificationCategory = ["GRADES", "ATTENDANCE", "SCHEDULE", "STUDY_ROOMS", "GROUPS", "ACHIEVEMENTS", "MISSIONS"] as const;
export type NotificationCategory = typeof NotificationCategory[number];

export const NotificationLevel = ["ALL", "MENTIONS", "NONE"] as const;
export type NotificationLevel = typeof NotificationLevel[number];

export const NotificationType = ["ACCOUNT_UNBLOCKED", "TUTOR_APPLICATION_SUBMITTED", "TUTOR_APPLICATION_APPROVED", "TUTOR_APPLICATION_REJECTED", "STUDYROOM_LEFT", "STUDYROOM_UPDATED", "STUDYROOM_CANCELLED", "STUDYROOM_RATING_OPEN", "ACHIEVEMENT_EARNED", "MISSION_COMPLETED", "GROUP_PUBLISHED", "GROUP_UPDATED", "TICKET_ANSWERED", "TICKET_RESOLVED", "CHAT_MESSAGES", "GRADE_GIVEN", "GRADE_CHANGED", "FINAL_GRADE_SET", "SCHEDULE_PUBLISHED", "EVALUATION_SESSION_SCHEDULED", "EVALUATION_SESSION_CHANGED", "EVALUATION_SESSION_CANCELLED", "CLASS_MOVED", "CLASS_MOVE_REJECTED", "ATTENDANCE_WARNING", "ATTENDANCE_BELOW_MINIMUM"] as const;
export type NotificationType = typeof NotificationType[number];

export const NotificationTarget = ["STUDYROOM", "ASSIGNMENT", "TUTOR_APPLICATION", "ACHIEVEMENT", "MISSION", "TICKET", "CHAT", "SUBJECT_EDITION"] as const;
export type NotificationTarget = typeof NotificationTarget[number];

export const NoteColour = ["YELLOW", "PINK", "BLUE", "GREEN"] as const;
export type NoteColour = typeof NoteColour[number];

export const RoomType = ["CLASSROOM", "LAB", "AUDITORIUM"] as const;
export type RoomType = typeof RoomType[number];

export const TicketCategory = ["ACCOUNT", "GRADES_AND_ENROLMENT", "TECHNICAL", "OTHER"] as const;
export type TicketCategory = typeof TicketCategory[number];

export const TicketStatus = ["OPEN", "IN_PROGRESS", "RESOLVED"] as const;
export type TicketStatus = typeof TicketStatus[number];

export const ScheduleStatus = ["DRAFT", "PUBLISHED"] as const;
export type ScheduleStatus = typeof ScheduleStatus[number];

export const GenerationStatus = ["RUNNING", "DONE", "FAILED"] as const;
export type GenerationStatus = typeof GenerationStatus[number];

export const Sticker = ["HELLO", "THANK_YOU", "ON_IT", "COFFEE_BREAK", "EXAM_PANIC", "ALL_NIGHTER", "PASSED", "GRADUATED", "SANTA", "SNOWMAN", "GIFT", "REINDEER", "BUNNY", "HATCHING", "EGG_HUNT", "CHOCOLATE", "GHOST", "PUMPKIN", "WITCH", "VAMPIRE", "SUNGLASSES", "ICE_CREAM", "POOL_FLOAT", "SARDINE", "LAUGHING", "MIND_BLOWN", "PARTY", "LOVE", "STUDY_ROCKET", "STUDY_TROPHY", "STUDY_BOOKS", "STUDY_LIGHTBULB", "STUDY_TIMER", "STUDY_FLASHCARDS", "STUDY_SPROUT", "STUDY_PUZZLE"] as const;
export type Sticker = typeof Sticker[number];

export const HomeCard = ["STUDENT_PASS", "GETTING_STARTED", "NEXT_ACHIEVEMENT", "TUTORING", "QUICK_ACTIONS", "WEEK", "STICKY_NOTES"] as const;
export type HomeCard = typeof HomeCard[number];

export const Mission = [
  "SEND_MESSAGE", "MAKE_STUDY_NOTE", "CONTRIBUTE_TO_GROUP", "BOOK_A_SEAT", "STUDY_TOGETHER",
  "GIVE_TUTOR_FEEDBACK", "RUN_A_STUDYROOM", "KEEP_IN_TOUCH", "KEEP_YOUR_GROUP_MOVING",
  "BUILD_YOUR_NOTEBOOK", "BUILD_A_ROUTINE",
] as const;
export type Mission = typeof Mission[number];

export const MissionCadence = ["ONE_OFF", "DAILY", "WEEKLY"] as const;
export type MissionCadence = typeof MissionCadence[number];

export const StoreItemKind = ["FRAME", "PICTURE_EFFECT", "NAME_GRADIENT", "STICKER", "PASS_SKIN", "TITLE", "OPENING_EFFECT"] as const;
export type StoreItemKind = typeof StoreItemKind[number];
