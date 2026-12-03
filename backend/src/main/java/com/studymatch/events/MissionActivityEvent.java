package com.studymatch.events;

import java.time.LocalDate;
import java.util.Map;

import com.studymatch.enums.Mission.Action;

// Published only after a domain action succeeds and consumed in that action's transaction.
public record MissionActivityEvent(Map<Long, Action> activities, LocalDate plannedFor) {

  public MissionActivityEvent(Long studentNumber, Action action) {
    this(Map.of(studentNumber, action), null);
  }
}
