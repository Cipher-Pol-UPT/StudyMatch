package com.studymatch.controllers;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.studymatch.dtos.CalendarEventDTO;
import com.studymatch.dtos.CalendarQueryDTO;
import com.studymatch.enums.CalendarEventType;
import com.studymatch.exceptions.ErrorCode;
import com.studymatch.exceptions.ErrorCodes;
import com.studymatch.models.User;
import com.studymatch.services.CalendarService;
import com.studymatch.services.SubjectEditionService;
import com.studymatch.services.UserService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;

@RestController
@RequestMapping("/calendar")
@PreAuthorize("hasAnyRole('STUDENT', 'TEACHER')")
@Tag(name = "Calendar", description = "Your lessons, assignment dates, evaluation sessions and StudyRooms (#357)")
public class CalendarController {

  private final UserService userService;
  private final SubjectEditionService subjectEditionService;
  private final CalendarService calendarService;

  public CalendarController(UserService userService, SubjectEditionService subjectEditionService,
      CalendarService calendarService) {
    this.userService = userService;
    this.subjectEditionService = subjectEditionService;
    this.calendarService = calendarService;
  }

  @GetMapping
  @Operation(summary = "Your events from one day to another, both included, up to 42 days. Students get their "
      + "classes' lessons, their subjects' assignment dates, their own evaluation sessions and the StudyRooms they "
      + "joined or host; teachers the lessons of the classes they teach and their editions' assignment dates and "
      + "evaluation sessions. Lessons from published schedules and the ones Staff made by hand, assignments as "
      + "all-day events")
  @ErrorCodes({ ErrorCode.CALENDAR_PERIOD_INVALID, ErrorCode.NOT_FOUND })
  public ResponseEntity<List<CalendarEventDTO>> getCalendar(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
      @Parameter(description = "only these types, every type when left out") @RequestParam(required = false)
      Set<CalendarEventType> type,
      @Parameter(description = "only this subject edition, with the StudyRooms of its subject")
      @RequestParam(required = false) Long subjectEditionId,
      Authentication authentication) {
    CalendarQueryDTO query = new CalendarQueryDTO(from, to, type, subjectEditionId);
    String subjectCode = subjectEditionId == null ? null : subjectEditionService.getSubjectCode(subjectEditionId);
    User user = userService.getByInstitutionalEmail(authentication.getName());
    return ResponseEntity.ok(query.arrange(calendarService.eventsOf(user, query), subjectCode));
  }

}
