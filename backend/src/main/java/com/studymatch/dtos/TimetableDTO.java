package com.studymatch.dtos;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

// a week of a class section, a teacher or a room, from Monday. only a room's has evaluation sessions
public record TimetableDTO(LocalDate weekStart, List<TimetableLessonDTO> lessons,
    List<TimetableEvaluationDTO> evaluationSessions) {

  // the Monday of the week the day is in, this week with no day
  public static LocalDate mondayOf(LocalDate day) {
    return (day == null ? LocalDate.now() : day).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
  }

}
