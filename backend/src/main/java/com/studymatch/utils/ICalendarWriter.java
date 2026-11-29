package com.studymatch.utils;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.enums.CalendarEventType;

// the calendar feed (#454) as iCalendar (RFC 5545), what Google Calendar and Apple Calendar subscribe to.
// the app's times are Lisbon's, so they go out in UTC and the file needs no time zone of its own
public final class ICalendarWriter {

  private static final ZoneId ZONE = ZoneId.of("Europe/Lisbon");

  private static final String CRLF = "\r\n";
  private static final int MAX_LINE_BYTES = 75;
  private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("yyyyMMdd");
  private static final DateTimeFormatter UTC = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'");

  private ICalendarWriter() {
  }

  public static String write(List<CalendarEventDTO> events, LocalDateTime now) {
    StringBuilder out = new StringBuilder();
    line(out, "BEGIN:VCALENDAR");
    line(out, "VERSION:2.0");
    line(out, "PRODID:-//StudyMatch//Calendar//EN");
    line(out, "CALSCALE:GREGORIAN");
    line(out, "METHOD:PUBLISH");
    line(out, "X-WR-CALNAME:StudyMatch");
    for (CalendarEventDTO event : events) {
      event(out, event, utc(now));
    }
    line(out, "END:VCALENDAR");
    return out.toString();
  }

  private static void event(StringBuilder out, CalendarEventDTO event, String stamp) {
    line(out, "BEGIN:VEVENT");
    line(out, "UID:" + uid(event));
    line(out, "DTSTAMP:" + stamp);
    if (event.allDay()) {
      // an all-day end is the day after, not included
      line(out, "DTSTART;VALUE=DATE:" + DATE.format(event.date()));
      line(out, "DTEND;VALUE=DATE:" + DATE.format(event.date().plusDays(1)));
    } else {
      line(out, "DTSTART:" + utc(event.startsAt()));
      // a lesson Staff made by hand has no end, and RFC 5545 lets an event go without one
      if (event.endsAt() != null) {
        line(out, "DTEND:" + utc(event.endsAt()));
      }
    }
    line(out, "SUMMARY:" + escape(summary(event)));
    if (event.room() != null) {
      line(out, "LOCATION:" + escape(event.room()));
    }
    if (event.classSection() != null) {
      line(out, "DESCRIPTION:" + escape(event.subjectCode() + " " + event.classSection()));
    }
    line(out, "END:VEVENT");
  }

  // the same event keeps its uid between refreshes, so the app updates it instead of adding a copy.
  // a session carries its assignment's id and an assignment can have several, so its start goes in too
  private static String uid(CalendarEventDTO event) {
    String type = event.type().name().toLowerCase(Locale.ROOT).replace('_', '-');
    String uid = type + "-" + event.id();
    if (event.type() == CalendarEventType.EVALUATION_SESSION) {
      uid += "-" + utc(event.startsAt());
    }
    return uid + "@studymatch";
  }

  // a lesson's title is already its subject, an assignment's is only its own name
  private static String summary(CalendarEventDTO event) {
    return switch (event.type()) {
      case LESSON -> event.title();
      case STUDY_ROOM -> "StudyRoom: " + event.subject();
      case ASSIGNMENT, EVALUATION_SESSION -> event.subject() + ": " + event.title();
    };
  }

  private static String utc(LocalDateTime time) {
    return UTC.format(time.atZone(ZONE).withZoneSameInstant(ZoneOffset.UTC));
  }

  // backslash first, or the ones added for the others would be escaped again
  static String escape(String text) {
    return text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
        .replace("\r\n", "\\n").replace("\n", "\\n");
  }

  // lines over 75 bytes go on as a new line starting with a space, never in the middle of a character
  static void line(StringBuilder out, String text) {
    int bytes = 0;
    for (int i = 0; i < text.length(); ) {
      int codePoint = text.codePointAt(i);
      String character = new String(Character.toChars(codePoint));
      int size = character.getBytes(StandardCharsets.UTF_8).length;
      if (bytes + size > MAX_LINE_BYTES) {
        out.append(CRLF).append(' ');
        bytes = 1;
      }
      out.append(character);
      bytes += size;
      i += Character.charCount(codePoint);
    }
    out.append(CRLF);
  }

}
