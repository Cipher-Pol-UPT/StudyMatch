package com.studymatch.enums;

// the message code of a notification, the frontend translates it with the notification's params.
// the category is what turns it off in the preferences (#458), the ones without one always arrive: they answer
// something the user asked for or are about their account
public enum NotificationType {

  ACCOUNT_UNBLOCKED(null),
  TUTOR_APPLICATION_SUBMITTED(null),
  TUTOR_APPLICATION_APPROVED(null),
  TUTOR_APPLICATION_REJECTED(null),
  STUDYROOM_LEFT(NotificationCategory.STUDY_ROOMS),
  STUDYROOM_UPDATED(NotificationCategory.STUDY_ROOMS),
  STUDYROOM_CANCELLED(NotificationCategory.STUDY_ROOMS),
  STUDYROOM_RATING_OPEN(NotificationCategory.STUDY_ROOMS),
  ACHIEVEMENT_EARNED(NotificationCategory.ACHIEVEMENTS),
  MISSION_COMPLETED(NotificationCategory.MISSIONS),
  GROUP_PUBLISHED(NotificationCategory.GROUPS),
  GROUP_UPDATED(NotificationCategory.GROUPS),
  TICKET_ANSWERED(null),
  TICKET_RESOLVED(null),
  // chats have their own level instead, see ChatSettings
  CHAT_MESSAGES(null),
  GRADE_GIVEN(NotificationCategory.GRADES),
  GRADE_CHANGED(NotificationCategory.GRADES),
  FINAL_GRADE_SET(NotificationCategory.GRADES),
  SCHEDULE_PUBLISHED(NotificationCategory.SCHEDULE),
  EVALUATION_SESSION_SCHEDULED(NotificationCategory.SCHEDULE),
  EVALUATION_SESSION_CHANGED(NotificationCategory.SCHEDULE),
  EVALUATION_SESSION_CANCELLED(NotificationCategory.SCHEDULE),
  // the teacher who asked for the move gets it anyway, see MoveRequestService
  CLASS_MOVED(NotificationCategory.SCHEDULE),
  CLASS_MOVE_REJECTED(null),
  ATTENDANCE_WARNING(NotificationCategory.ATTENDANCE),
  ATTENDANCE_BELOW_MINIMUM(NotificationCategory.ATTENDANCE);

  private final NotificationCategory category;

  NotificationType(NotificationCategory category) {
    this.category = category;
  }

  // null when it can't be turned off
  public NotificationCategory getCategory() {
    return category;
  }

}
