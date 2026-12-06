package com.studymatch.enums;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;

public enum MissionCadence {
  ONE_OFF,
  DAILY,
  WEEKLY;

  public LocalDate startOf(LocalDate day) {
    return switch (this) {
      case ONE_OFF -> LocalDate.ofEpochDay(0);
      case DAILY -> day;
      case WEEKLY -> day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    };
  }

  public LocalDate nextStart(LocalDate day) {
    return switch (this) {
      case ONE_OFF -> null;
      case DAILY -> day.plusDays(1);
      case WEEKLY -> startOf(day).plusWeeks(1);
    };
  }
}
