package com.studymatch.enums;

import static com.studymatch.enums.MissionCadence.DAILY;
import static com.studymatch.enums.MissionCadence.WEEKLY;

// Each verified action can contribute to more than one mission. A per-day limit makes a goal span distinct dates.
public enum Mission {
  SEND_MESSAGE(DAILY, Action.PEER_MESSAGE, 1, 1, 50),
  MAKE_STUDY_NOTE(DAILY, Action.NOTE_CREATED, 1, 1, 50),
  CONTRIBUTE_TO_GROUP(DAILY, Action.GROUP_MESSAGE, 1, 1, 50),
  PLAN_YOUR_STUDY(DAILY, Action.TASK_PLANNED, 1, 1, 50),
  FINISH_A_TASK(DAILY, Action.TASK_COMPLETED, 1, 1, 50),
  BOOK_A_SEAT(WEEKLY, Action.BOOKING_STARTED, 1, 1, 100),
  STUDY_TOGETHER(WEEKLY, Action.ROOM_ATTENDED, 1, 1, 100),
  GIVE_TUTOR_FEEDBACK(WEEKLY, Action.TUTOR_RATED, 1, 1, 100),
  RUN_A_STUDYROOM(WEEKLY, Action.ROOM_HOSTED, 1, 1, 100),
  KEEP_IN_TOUCH(WEEKLY, Action.PEER_MESSAGE, 2, 1, 100),
  KEEP_YOUR_GROUP_MOVING(WEEKLY, Action.GROUP_MESSAGE, 2, 1, 100),
  BUILD_YOUR_NOTEBOOK(WEEKLY, Action.NOTE_CHANGED, 3, 1, 100),
  MAKE_A_WEEKLY_PLAN(WEEKLY, Action.TASK_PLANNED, 3, 2, 100),
  FOLLOW_THROUGH(WEEKLY, Action.TASK_COMPLETED, 3, 2, 100),
  BUILD_A_ROUTINE(WEEKLY, Action.TWO_DAILIES_COMPLETED, 3, 1, 100);

  public enum Action {
    PEER_MESSAGE, GROUP_MESSAGE, NOTE_CREATED, NOTE_CHANGED, TASK_PLANNED, TASK_COMPLETED,
    BOOKING_STARTED, ROOM_ATTENDED, ROOM_HOSTED, TUTOR_RATED, TWO_DAILIES_COMPLETED
  }

  private final MissionCadence cadence;
  private final Action action;
  private final int goal;
  private final int perDay;
  private final int coins;

  Mission(MissionCadence cadence, Action action, int goal, int perDay, int coins) {
    this.cadence = cadence;
    this.action = action;
    this.goal = goal;
    this.perDay = perDay;
    this.coins = coins;
  }

  public MissionCadence cadence() {
    return cadence;
  }

  public Action action() {
    return action;
  }

  public int goal() {
    return goal;
  }

  public int perDay() {
    return perDay;
  }

  public int coins() {
    return coins;
  }
}
