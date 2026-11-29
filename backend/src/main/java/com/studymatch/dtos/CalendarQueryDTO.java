package com.studymatch.dtos;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;

import com.studymatch.enums.CalendarEventType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.StudyMatchException;

// the calendar's period, both days included, and its filters. no types is every type, no edition every subject
public record CalendarQueryDTO(LocalDate from, LocalDate to, Set<CalendarEventType> types, Long subjectEditionId) {

  // six weeks fits any month the page shows
  public static final int MAX_DAYS = 42;

  // the page's period, the feed (#454) makes its own longer one without this
  public static CalendarQueryDTO of(LocalDate from, LocalDate to, Set<CalendarEventType> types,
      Long subjectEditionId) {
    if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) >= MAX_DAYS) {
      throw new StudyMatchException(ErrorCode.CALENDAR_PERIOD_INVALID, Map.of("max", MAX_DAYS));
    }
    return new CalendarQueryDTO(from, to, types, subjectEditionId);
  }

  public boolean wants(CalendarEventType type) {
    return types == null || types.isEmpty() || types.contains(type);
  }

  public LocalDateTime start() {
    return from.atStartOfDay();
  }

  // the day after the last, where a [start, end) search stops
  public LocalDateTime end() {
    return to.plusDays(1).atStartOfDay();
  }

  // a StudyRoom has no edition, so the subject filter keeps it when it's the edition's subject. all-day first
  public List<CalendarEventDTO> arrange(List<CalendarEventDTO> events, String subjectCode) {
    return events.stream()
        .filter(event -> subjectEditionId == null || subjectEditionId.equals(event.subjectEditionId())
            || event.subjectEditionId() == null && event.subjectCode().equals(subjectCode))
        .sorted(Comparator.comparing(CalendarEventDTO::date)
            .thenComparing(event -> !event.allDay())
            .thenComparing(CalendarEventDTO::startsAt, Comparator.nullsFirst(Comparator.naturalOrder())))
        .toList();
  }

}
