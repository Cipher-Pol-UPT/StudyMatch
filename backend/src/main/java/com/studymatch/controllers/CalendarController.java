package com.studymatch.controllers;

import java.time.LocalDate;
import java.util.ArrayList;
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
import com.studymatch.models.ClassSection;
import com.studymatch.models.Enrolment;
import com.studymatch.models.Student;
import com.studymatch.models.SubjectEdition;
import com.studymatch.models.User;
import com.studymatch.services.AssignmentService;
import com.studymatch.services.ClassSectionService;
import com.studymatch.services.EnrolmentService;
import com.studymatch.services.EvaluationSessionService;
import com.studymatch.services.LessonService;
import com.studymatch.services.StudyRoomService;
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
  private final EnrolmentService enrolmentService;
  private final ClassSectionService classSectionService;
  private final SubjectEditionService subjectEditionService;
  private final LessonService lessonService;
  private final AssignmentService assignmentService;
  private final EvaluationSessionService evaluationSessionService;
  private final StudyRoomService studyRoomService;

  public CalendarController(UserService userService, EnrolmentService enrolmentService,
      ClassSectionService classSectionService, SubjectEditionService subjectEditionService,
      LessonService lessonService, AssignmentService assignmentService,
      EvaluationSessionService evaluationSessionService, StudyRoomService studyRoomService) {
    this.userService = userService;
    this.enrolmentService = enrolmentService;
    this.classSectionService = classSectionService;
    this.subjectEditionService = subjectEditionService;
    this.lessonService = lessonService;
    this.assignmentService = assignmentService;
    this.evaluationSessionService = evaluationSessionService;
    this.studyRoomService = studyRoomService;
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
    List<CalendarEventDTO> events = user instanceof Student student ? ofStudent(student, query) : ofTeacher(user, query);
    return ResponseEntity.ok(query.arrange(events, subjectCode));
  }

  // the student's class in every subject they're enrolled in, this year's and the ones before
  private List<CalendarEventDTO> ofStudent(Student student, CalendarQueryDTO query) {
    List<Enrolment> enrolments = enrolmentService.getEnrolments(student);
    List<CalendarEventDTO> events = new ArrayList<>();
    if (query.wants(CalendarEventType.LESSON)) {
      events.addAll(lessonService.calendarOf(enrolments.stream().map(Enrolment::getClassSection).toList(), query));
    }
    if (query.wants(CalendarEventType.ASSIGNMENT)) {
      events.addAll(assignmentService.calendarOf(enrolments.stream().map(Enrolment::getSubjectEdition).toList(),
          query));
    }
    if (query.wants(CalendarEventType.EVALUATION_SESSION)) {
      events.addAll(evaluationSessionService.calendarOfStudent(student.getNumber(), query));
    }
    if (query.wants(CalendarEventType.STUDY_ROOM)) {
      events.addAll(studyRoomService.calendarOf(student.getNumber(), query));
    }
    return events;
  }

  // lessons of the classes they teach; assignments and sessions of every edition they're a teacher of
  private List<CalendarEventDTO> ofTeacher(User teacher, CalendarQueryDTO query) {
    List<CalendarEventDTO> events = new ArrayList<>();
    if (query.wants(CalendarEventType.LESSON)) {
      List<ClassSection> sections = classSectionService.listTaughtBy(teacher.getNumber());
      events.addAll(lessonService.calendarOf(sections, query));
    }
    List<SubjectEdition> editions = subjectEditionService.findTaughtBy(teacher.getNumber());
    if (query.wants(CalendarEventType.ASSIGNMENT)) {
      events.addAll(assignmentService.calendarOf(editions, query));
    }
    if (query.wants(CalendarEventType.EVALUATION_SESSION)) {
      events.addAll(evaluationSessionService.calendarOfEditions(editions, query));
    }
    return events;
  }

}
