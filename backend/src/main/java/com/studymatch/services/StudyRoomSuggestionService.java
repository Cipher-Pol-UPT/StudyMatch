package com.studymatch.services;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.dtos.StudyRoomDTO;
import com.studymatch.enums.CalendarEventType;
import com.studymatch.models.Student;

// StudyRoom suggestions (#449): the StudyRooms that fit around a student's week. The busy times come from the
// calendar itself (#357), so a suggestion never lands on something the calendar shows
@Service
public class StudyRoomSuggestionService {

  // what fills a student's time, the calendar's events that aren't all day
  private static final Set<CalendarEventType> BUSY = Set.of(CalendarEventType.LESSON,
      CalendarEventType.EVALUATION_SESSION, CalendarEventType.STUDY_ROOM);

  private final CalendarService calendarService;
  private final StudyRoomService studyRoomService;

  public StudyRoomSuggestionService(CalendarService calendarService, StudyRoomService studyRoomService) {
    this.calendarService = calendarService;
    this.studyRoomService = studyRoomService;
  }

  // up to three, the soonest first, looking as far ahead as the calendar does. Without a published timetable there
  // are no lessons in the way, so the student's open StudyRooms are suggested by date
  @Transactional(readOnly = true)
  public List<StudyRoomDTO> suggest(Student student) {
    LocalDate today = LocalDate.now();
    CalendarQueryDTO period = new CalendarQueryDTO(today, today.plusDays(CalendarQueryDTO.MAX_DAYS - 1L), BUSY, null);
    return studyRoomService.suggest(student.getNumber(), calendarService.ofStudent(student, period), period.end());
  }

}
