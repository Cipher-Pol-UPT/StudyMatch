package com.studymatch.enums;

import java.util.Arrays;
import java.util.List;
import java.util.Set;

// what a user can turn off in their preferences (#458), each with the roles that get its notifications
public enum NotificationCategory {

  GRADES(Role.STUDENT),
  ATTENDANCE(Role.STUDENT),
  SCHEDULE(Role.STUDENT, Role.TEACHER),
  STUDY_ROOMS(Role.STUDENT),
  GROUPS(Role.STUDENT),
  ACHIEVEMENTS(Role.STUDENT),
  MISSIONS(Role.STUDENT);

  private final Set<Role> roles;

  NotificationCategory(Role... roles) {
    this.roles = Set.of(roles);
  }

  public boolean isFor(Role role) {
    return roles.contains(role);
  }

  // in this order on the profile
  public static List<NotificationCategory> of(Role role) {
    return Arrays.stream(values()).filter(category -> category.isFor(role)).toList();
  }

}
