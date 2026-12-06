package com.studymatch.utils;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.enums.CalendarEventType;

class ICalendarWriterTest {

  private static final LocalDateTime NOW = LocalDateTime.of(2026, 11, 29, 12, 0);

  private static CalendarEventDTO lesson(LocalDateTime start) {
    return new CalendarEventDTO(CalendarEventType.LESSON, 7L, "Databases", 3L, "DB", "Databases", false,
        start.toLocalDate(), start, start.plusHours(2), "T1", "B104", null, null, null);
  }

  // a session of assignment 9
  private static CalendarEventDTO session(long sessionId, LocalDateTime start, String room) {
    return new CalendarEventDTO(CalendarEventType.EVALUATION_SESSION, 9L, "Exam", 3L, "DB", "Databases", false,
        start.toLocalDate(), start, start.plusHours(2), null, room, sessionId, null, null);
  }

  @Test
  @DisplayName("The file is one calendar with an event per entry, every line ending in CRLF")
  void calendarWithEvents() {
    // Act
    String ics = ICalendarWriter.write(List.of(lesson(LocalDateTime.of(2026, 12, 1, 9, 0))), NOW);

    // Assert
    assertTrue(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
    assertTrue(ics.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n"));
    assertTrue(ics.contains("\r\nDTSTAMP:20261129T120000Z\r\n"));
    assertFalse(ics.replace("\r\n", "").contains("\n"));
  }

  @Test
  @DisplayName("No events is still a valid calendar, just empty")
  void noEvents() {
    // Act
    String ics = ICalendarWriter.write(List.of(), NOW);

    // Assert
    assertFalse(ics.contains("BEGIN:VEVENT"));
    assertTrue(ics.endsWith("END:VCALENDAR\r\n"));
  }

  @Test
  @DisplayName("Lisbon's times go out in UTC: the same in winter, an hour earlier in summer")
  void timesInUtc() {
    // Act
    String winter = ICalendarWriter.write(List.of(lesson(LocalDateTime.of(2026, 12, 1, 9, 0))), NOW);
    String summer = ICalendarWriter.write(List.of(lesson(LocalDateTime.of(2026, 7, 1, 9, 0))), NOW);

    // Assert
    assertTrue(winter.contains("\r\nDTSTART:20261201T090000Z\r\nDTEND:20261201T110000Z\r\n"));
    assertTrue(summer.contains("\r\nDTSTART:20260701T080000Z\r\nDTEND:20260701T100000Z\r\n"));
  }

  @Test
  @DisplayName("A lesson Staff made by hand has no end, so it goes out with only its start")
  void lessonWithoutEnd() {
    // Arrange
    LocalDateTime start = LocalDateTime.of(2026, 12, 1, 9, 0);
    CalendarEventDTO lesson = new CalendarEventDTO(CalendarEventType.LESSON, 8L, "Databases", 3L, "DB", "Databases",
        false, start.toLocalDate(), start, null, "T1", null, null, null, null);

    // Act
    String ics = ICalendarWriter.write(List.of(lesson), NOW);

    // Assert
    assertTrue(ics.contains("\r\nDTSTART:20261201T090000Z\r\nSUMMARY:Databases\r\n"));
    assertFalse(ics.contains("DTEND"));
  }

  @Test
  @DisplayName("An assignment is an all-day event that ends the day after, not included")
  void assignmentIsAllDay() {
    // Arrange
    CalendarEventDTO assignment = new CalendarEventDTO(CalendarEventType.ASSIGNMENT, 5L, "Project", 3L, "DB",
        "Databases", true, LocalDate.of(2026, 12, 31), null, null, null, null, null, null, null);

    // Act
    String ics = ICalendarWriter.write(List.of(assignment), NOW);

    // Assert
    assertTrue(ics.contains("\r\nDTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n"));
    assertTrue(ics.contains("\r\nSUMMARY:Databases: Project\r\n"));
    assertFalse(ics.contains("LOCATION"));
  }

  @Test
  @DisplayName("A lesson has its subject as the summary, its room as the location and its class in the description")
  void lessonFields() {
    // Act
    String ics = ICalendarWriter.write(List.of(lesson(LocalDateTime.of(2026, 12, 1, 9, 0))), NOW);

    // Assert
    assertTrue(ics.contains("\r\nUID:lesson-7@studymatch\r\n"));
    assertTrue(ics.contains("\r\nSUMMARY:Databases\r\n"));
    assertTrue(ics.contains("\r\nLOCATION:B104\r\n"));
    assertTrue(ics.contains("\r\nDESCRIPTION:DB T1\r\n"));
  }

  @Test
  @DisplayName("A StudyRoom says so in the summary")
  void studyRoomSummary() {
    // Arrange
    LocalDateTime start = LocalDateTime.of(2026, 12, 2, 16, 0);
    CalendarEventDTO room = new CalendarEventDTO(CalendarEventType.STUDY_ROOM, 4L, "Databases", null, "DB",
        "Databases", false, start.toLocalDate(), start, start.plusHours(1), null, null, null, true, "Recursion");

    // Act
    String ics = ICalendarWriter.write(List.of(room), NOW);

    // Assert
    assertTrue(ics.contains("\r\nUID:study-room-4@studymatch\r\n"));
    assertTrue(ics.contains("\r\nSUMMARY:StudyRoom: Databases\r\n"));
  }

  @Test
  @DisplayName("Two rooms with the same assignment at the same time get different uids, from each session's own id")
  void sessionsOfOneAssignment() {
    // Arrange
    LocalDateTime start = LocalDateTime.of(2026, 12, 3, 10, 0);

    // Act
    String ics = ICalendarWriter.write(List.of(session(21L, start, "B104"), session(22L, start, "B105")), NOW);

    // Assert
    assertTrue(ics.contains("\r\nUID:evaluation-session-21@studymatch\r\n"));
    assertTrue(ics.contains("\r\nUID:evaluation-session-22@studymatch\r\n"));
  }

  @Test
  @DisplayName("Commas, semicolons, backslashes and new lines are escaped, the backslash first")
  void escapesText() {
    // Act + Assert
    assertEquals("a\\,b\\;c\\\\d\\ne\\nf", ICalendarWriter.escape("a,b;c\\d\ne\r\nf"));
  }

  @Test
  @DisplayName("A line of exactly 75 bytes isn't folded, one of 76 goes on in a new line starting with a space "
      + "(boundary)")
  void foldsAt75Bytes() {
    // Arrange
    StringBuilder exact = new StringBuilder();
    StringBuilder over = new StringBuilder();

    // Act
    ICalendarWriter.line(exact, "a".repeat(75));
    ICalendarWriter.line(over, "a".repeat(76));

    // Assert
    assertEquals("a".repeat(75) + "\r\n", exact.toString());
    assertEquals("a".repeat(75) + "\r\n a\r\n", over.toString());
  }

  @Test
  @DisplayName("A character of two bytes that doesn't fit goes whole to the next line")
  void neverSplitsACharacter() {
    // Arrange
    StringBuilder out = new StringBuilder();

    // Act
    ICalendarWriter.line(out, "a".repeat(74) + "é");

    // Assert
    assertEquals("a".repeat(74) + "\r\n é\r\n", out.toString());
  }

}
